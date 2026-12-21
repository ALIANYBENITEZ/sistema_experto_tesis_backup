"""Prepara datos de facturación para una demostración controlada.

Uso desde backend con el entorno virtual activo:

    python scripts/preparar_demo_facturacion.py --empresa-id 1

El script es idempotente: crea los planes faltantes y el período mensual
solicitado si no existen. No borra pagos, consumos ni períodos anteriores y no
reinicia un período que ya tenga movimientos.
"""
import argparse
import os
from calendar import monthrange
from datetime import datetime, timezone

from app import create_app
from app.extensions import db
from app.models import Empresa
from app.models.facturacion import EmpresaPlan, PeriodoFacturacion, Plan


PLANES_DEMO = (
    {
        "nombre": "Bronce",
        "cantidad_reportes_incluidos": 15,
        "precio_plan": 150000,
        "precio_reporte_incluido": 10000,
        "precio_reporte_sobre_facturado": 12000,
    },
    {
        "nombre": "Plata",
        "cantidad_reportes_incluidos": 30,
        "precio_plan": 270000,
        "precio_reporte_incluido": 9000,
        "precio_reporte_sobre_facturado": 10000,
    },
    {
        "nombre": "Oro",
        "cantidad_reportes_incluidos": 50,
        "precio_plan": 400000,
        "precio_reporte_incluido": 8000,
        "precio_reporte_sobre_facturado": 8000,
    },
)


def asegurar_planes():
    """Crea solamente los planes que aún no existen; no sobrescribe precios."""
    planes = {}
    for datos in PLANES_DEMO:
        plan = Plan.query.filter_by(nombre=datos["nombre"]).first()
        if not plan:
            plan = Plan(**datos)
            db.session.add(plan)
            db.session.flush()
            print(f"Plan creado: {plan.nombre}")
        else:
            print(f"Plan existente: {plan.nombre}")
        planes[plan.nombre] = plan
    return planes


def asegurar_plan_empresa(empresa, plan):
    plan_vigente = EmpresaPlan.query.filter_by(
        empresa_id=empresa.id, estado="activo"
    ).first()
    if plan_vigente:
        return plan_vigente, False

    asignacion = EmpresaPlan(
        empresa_id=empresa.id,
        plan_id=plan.id,
        precio_plan_contratado=plan.precio_plan,
        cantidad_reportes_incluidos=plan.cantidad_reportes_incluidos,
        precio_reporte_sobre_facturado=plan.precio_reporte_sobre_facturado,
    )
    db.session.add(asignacion)
    db.session.flush()
    return asignacion, True


def asegurar_periodo(empresa, plan_empresa, anio, mes):
    periodo = PeriodoFacturacion.query.filter_by(
        empresa_id=empresa.id, anio=anio, mes=mes
    ).first()
    if periodo:
        return periodo, False

    ultimo_dia = monthrange(anio, mes)[1]
    fecha_inicio = datetime(anio, mes, 1, tzinfo=timezone.utc)
    fecha_fin = datetime(anio, mes, ultimo_dia, 23, 59, 59, tzinfo=timezone.utc)
    precio = int(plan_empresa.precio_plan_contratado)

    periodo = PeriodoFacturacion(
        empresa_id=empresa.id,
        empresa_plan_id=plan_empresa.id,
        anio=anio,
        mes=mes,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        cantidad_reportes_incluidos=plan_empresa.cantidad_reportes_incluidos,
        monto_plan=precio,
        monto_total=precio,
        monto_pagado=0,
        saldo_pendiente=precio,
        estado="PENDIENTE",
    )
    db.session.add(periodo)
    db.session.flush()
    return periodo, True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--empresa-id",
        type=int,
        required=True,
        help="ID de la empresa de demostración; evita modificar empresas por accidente.",
    )
    parser.add_argument(
        "--anio",
        type=int,
        default=int(os.getenv("DEMO_FACTURACION_ANIO", "2026")),
    )
    parser.add_argument(
        "--mes",
        type=int,
        default=int(os.getenv("DEMO_FACTURACION_MES", "12")),
    )
    parser.add_argument(
        "--plan",
        default=os.getenv("DEMO_FACTURACION_PLAN", "Plata"),
        choices=[p["nombre"] for p in PLANES_DEMO],
        help="Plan que se asignará solo si la empresa aún no tiene uno activo.",
    )
    args = parser.parse_args()

    if not 1 <= args.mes <= 12:
        parser.error("--mes debe estar entre 1 y 12")
    if args.anio < 2000:
        parser.error("--anio no parece válido")

    app = create_app()
    with app.app_context():
        empresa = Empresa.query.get(args.empresa_id)
        if not empresa or empresa.id == 0:
            raise SystemExit(f"Empresa no encontrada: {args.empresa_id}")

        try:
            db.create_all()
            planes = asegurar_planes()
            plan_empresa, asignado = asegurar_plan_empresa(
                empresa, planes[args.plan]
            )
            periodo, creado = asegurar_periodo(
                empresa, plan_empresa, args.anio, args.mes
            )
            db.session.commit()
        except Exception:
            db.session.rollback()
            raise

        print(f"Empresa: {empresa.id} - {empresa.nombre}")
        print(f"Plan activo: {plan_empresa.plan.nombre}")
        print(f"Asignación creada: {'sí' if asignado else 'no'}")
        print(f"Período: {periodo.mes:02d}/{periodo.anio}")
        print(f"Período creado: {'sí' if creado else 'no'}")
        print(f"Saldo pendiente: Gs. {int(periodo.saldo_pendiente)}")
        print("La simulación del pago se realiza desde Facturación con el flujo TEST.")


if __name__ == "__main__":
    main()
