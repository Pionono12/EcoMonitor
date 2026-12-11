import random
from datetime import datetime


class Sensor:

    def __init__(self, id_agente):
        self.id_agente = id_agente

    def generar_datos(self):
        return {
            "id_agente": self.id_agente,
            "timestamp": datetime.now().isoformat(),
            "temperatura": round(random.uniform(18, 35), 2),
            "humedad": round(random.uniform(40, 80), 2),
            "presion": round(random.uniform(990, 1030), 2)
        }
