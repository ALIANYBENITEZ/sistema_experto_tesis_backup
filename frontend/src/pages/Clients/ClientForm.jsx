import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { createClient, updateClient, getPaises, getDepartamentos, getCiudades } from '../../api/clientApi'
import toast from 'react-hot-toast'

// Normaliza una fecha (ISO o Date) a 'YYYY-MM-DD' sin desfase por zona horaria.
function toDateInput(valor) {
  if (!valor) return ''
  // Si ya viene como 'YYYY-MM-DD' (o ISO con hora), tomar solo la parte de fecha
  // evita el corrimiento de -1 día que produce new Date(...).toISOString().
  const soloFecha = String(valor).split('T')[0]
  return /^\d{4}-\d{2}-\d{2}$/.test(soloFecha) ? soloFecha : ''
}

export default function ClientForm({ client, onSaved, onCancel }) {
  const isEdit = Boolean(client)
  const hoyISO = new Date().toISOString().split('T')[0]
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    defaultValues: client
      ? { ...client, fecha_nacimiento: toDateInput(client.fecha_nacimiento) }
      : {
          tipo_doc: 'CI',
          num_doc: '', nombre: '', apellido: '', email: '',
          telefono: '', direccion: '', fecha_nacimiento: '',
          nacionalidad: '', id_ciudad: '',
          consentimiento_datos: false,
        },
  })

  const [paises, setPaises] = useState([])
  const [departamentos, setDepartamentos] = useState([])
  const [ciudades, setCiudades] = useState([])
  const [paisId, setPaisId] = useState(client?.nacionalidad || '')
  const [deptoId, setDeptoId] = useState('')
  const [esParaguay, setEsParaguay] = useState(false)

  // Cargar países al montar
  useEffect(() => {
    getPaises().then(r => setPaises(r.data.data)).catch(() => {})
  }, [])

  // Detectar si es Paraguay y cargar departamentos
  useEffect(() => {
    const esPy = paisId === 'PY'
    setEsParaguay(esPy)
    if (esPy) {
      getDepartamentos().then(r => setDepartamentos(r.data.data)).catch(() => {})
    } else {
      setDepartamentos([])
      setCiudades([])
      setDeptoId('')
      setValue('id_ciudad', '')
    }
  }, [paisId])

  // Si es edición y tiene ciudad, ubicar a qué departamento pertenece y
  // precargar la lista de ciudades de ese departamento.
  useEffect(() => {
    if (!isEdit || !client?.id_ciudad || departamentos.length === 0) return

    let cancelado = false
    const idCiudadCliente = Number(client.id_ciudad)

    ;(async () => {
      for (const d of departamentos) {
        if (cancelado) return
        try {
          const cr = await getCiudades(d.id)
          const found = cr.data.data.find(c => Number(c.id) === idCiudadCliente)
          if (found) {
            if (cancelado) return
            setDeptoId(String(d.id))
            setCiudades(cr.data.data)
            setValue('id_ciudad', String(idCiudadCliente))
            return
          }
        } catch { /* ignorar y seguir con el siguiente departamento */ }
      }
    })()

    return () => { cancelado = true }
  }, [isEdit, client, departamentos])

  // Al cambiar país
  const handlePaisChange = (e) => {
    const id = e.target.value
    setPaisId(id)
    setValue('nacionalidad', id, { shouldValidate: true, shouldDirty: true })
    setDeptoId('')
    setCiudades([])
    setValue('id_ciudad', '')
  }

  // Al cambiar departamento → cargar ciudades
  const handleDeptoChange = (e) => {
    const id = e.target.value
    setDeptoId(id)
    setCiudades([])
    setValue('id_ciudad', '')
    if (id) {
      getCiudades(id).then(r => setCiudades(r.data.data)).catch(() => {})
    }
  }

  const onSubmit = async (data) => {
    try {
      if (isEdit) {
        await updateClient(client.id, data)
        toast.success('Cliente actualizado')
      } else {
        await createClient(data)
        toast.success('Cliente registrado')
      }
      onSaved()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Error al guardar')
    }
  }

  // Si el submit no se ejecuta por errores de validación, avisar al usuario
  // (evita que "Actualizar" parezca no hacer nada).
  const onInvalid = (errs) => {
    const primerError = Object.values(errs)[0]
    toast.error(primerError?.message || 'Revise los datos del formulario')
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Tipo documento</label>
          <select className="input" {...register('tipo_doc', { required: 'Requerido' })}>
            <option value="CI">CI</option>
            <option value="RUC">RUC</option>
            <option value="PAS">Pasaporte</option>
          </select>
        </div>
        <div>
          <label className="label">N° Documento</label>
          <input
            className={`input ${errors.num_doc ? 'border-red-400' : ''}`}
            disabled={isEdit}
            {...register('num_doc', { required: 'Requerido' })}
          />
          {errors.num_doc && <p className="text-xs text-red-600 mt-1">{errors.num_doc.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Nombre *</label>
          <input className={`input ${errors.nombre ? 'border-red-400' : ''}`} {...register('nombre', { required: 'Requerido' })} />
          {errors.nombre && <p className="text-xs text-red-600 mt-1">{errors.nombre.message}</p>}
        </div>
        <div>
          <label className="label">Apellido *</label>
          <input className={`input ${errors.apellido ? 'border-red-400' : ''}`} {...register('apellido', { required: 'Requerido' })} />
          {errors.apellido && <p className="text-xs text-red-600 mt-1">{errors.apellido.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Email *</label>
          <input
            type="email"
            className={`input ${errors.email ? 'border-red-400' : ''}`}
            {...register('email', {
              required: 'Requerido',
              pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Email inválido' },
            })}
          />
          {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
        </div>
        <div>
          <label className="label">Teléfono</label>
          <input
            className={`input ${errors.telefono ? 'border-red-400' : ''}`}
            inputMode="tel"
            {...register('telefono', {
              pattern: {
                value: /^[0-9+\-\s()]*$/,
                message: 'El teléfono solo admite números y los símbolos + - ( ) espacio',
              },
            })}
          />
          {errors.telefono && <p className="text-xs text-red-600 mt-1">{errors.telefono.message}</p>}
        </div>
      </div>

      {/* Nacionalidad y Ciudad */}
      <div className={`grid gap-4 ${esParaguay ? 'grid-cols-3' : 'grid-cols-1'}`}>
        <div>
          <label className="label">Nacionalidad *</label>
          <select
            className={`input ${errors.nacionalidad ? 'border-red-400' : ''}`}
            value={paisId}
            onChange={handlePaisChange}
          >
            <option value="">— Seleccionar país —</option>
            {paises.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
          <input type="hidden" {...register('nacionalidad', { required: 'Requerido' })} />
          {errors.nacionalidad && <p className="text-xs text-red-600 mt-1">{errors.nacionalidad.message}</p>}
        </div>

        {esParaguay && (
          <>
            <div>
              <label className="label">Departamento</label>
              <select className="input" value={deptoId} onChange={handleDeptoChange}>
                <option value="">— Seleccionar —</option>
                {departamentos.map(d => (
                  <option key={d.id} value={d.id}>{d.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Ciudad</label>
              <select className="input" disabled={!deptoId} {...register('id_ciudad')}>
                <option value="">— Seleccionar —</option>
                {ciudades.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>

      <div>
        <label className="label">Dirección *</label>
        <input
          className={`input ${errors.direccion ? 'border-red-400' : ''}`}
          {...register('direccion', { required: 'Requerido' })}
        />
        {errors.direccion && <p className="text-xs text-red-600 mt-1">{errors.direccion.message}</p>}
      </div>

      <div>
        <label className="label">Fecha de nacimiento *</label>
        <input
          type="date"
          max={hoyISO}
          className={`input ${errors.fecha_nacimiento ? 'border-red-400' : ''}`}
          {...register('fecha_nacimiento', {
            required: 'Requerido',
            validate: (v) => {
              if (!v) return 'Requerido'
              const nac = new Date(v)
              if (Number.isNaN(nac.getTime())) return 'Fecha inválida'
              const hoy = new Date()
              if (nac > hoy) return 'La fecha de nacimiento no puede ser futura'
              let edad = hoy.getFullYear() - nac.getFullYear()
              const m = hoy.getMonth() - nac.getMonth()
              if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--
              return edad >= 18 || 'El cliente debe ser mayor de edad (mínimo 18 años)'
            },
          })}
        />
        {errors.fecha_nacimiento && <p className="text-xs text-red-600 mt-1">{errors.fecha_nacimiento.message}</p>}
      </div>

      {!isEdit && (
        <div className={`rounded-lg border p-4 ${errors.consentimiento_datos ? 'border-red-300 bg-red-50' : 'border-blue-200 bg-blue-50'}`}>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
              {...register('consentimiento_datos', {
                required: 'Debe aceptar la autorización de uso de datos personales',
              })}
            />
            <span className="text-sm text-gray-700">
              El cliente autoriza el uso de sus datos conforme a la Ley N.º 7593/2025 de Protección de Datos Personales.
            </span>
          </label>
          <details className="mt-2 ml-7 text-xs text-gray-600">
            <summary className="cursor-pointer font-medium text-primary-700">Ver detalles</summary>
            <p className="mt-2 leading-relaxed">
              Los datos serán utilizados para el registro, la evaluación de riesgo y la generación de reportes dentro del sistema. La empresa no autoriza usos distintos de la finalidad informada. Cada usuario que acceda o utilice los datos es responsable de su uso indebido y de sus obligaciones de confidencialidad, sin perjuicio de las responsabilidades legales aplicables.
            </p>
          </details>
          {errors.consentimiento_datos && <p className="mt-2 ml-7 text-xs text-red-600">{errors.consentimiento_datos.message}</p>}
        </div>
      )}

      <div className="flex justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando…' : isEdit ? 'Actualizar' : 'Registrar'}
        </button>
      </div>
    </form>
  )
}
