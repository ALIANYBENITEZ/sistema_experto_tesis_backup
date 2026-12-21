"""Texto y metadatos del consentimiento de datos personales."""

CONSENTIMIENTO_VERSION = "1.0-ley-7593-2025"
CONSENTIMIENTO_TEXTO = (
    "El cliente autoriza el uso de sus datos personales para el registro, "
    "la evaluación de riesgo y la generación de reportes dentro del sistema, "
    "conforme a la Ley N.º 7593/2025 de Protección de Datos Personales. "
    "La empresa no autoriza usos distintos de la finalidad informada. "
    "Cada usuario que acceda o utilice los datos es responsable de su uso "
    "indebido y del cumplimiento de sus obligaciones de confidencialidad, "
    "sin perjuicio de las responsabilidades legales aplicables."
)


def consentimiento_aceptado(data: dict) -> bool:
    """Valida el valor booleano enviado por el formulario de consentimiento."""
    return data.get("consentimiento_datos") is True
