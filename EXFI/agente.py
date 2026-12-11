from sensor import Sensor


class Agente:

    def __init__(self, id_agente):
        self.sensor = Sensor(id_agente)
        self.estado = "NORMAL"

    def obtener_datos(self):

        if self.estado == "INACTIVO":
            return None

        datos = self.sensor.generar_datos()

        if self.estado == "ANOMALO":
            datos["temperatura"] = 85
            datos["humedad"] = 150

        return datos

    def simular_caida(self):
        self.estado = "INACTIVO"

    def simular_anomalia(self):
        self.estado = "ANOMALO"

    def reactivar(self):
        self.estado = "NORMAL"

    def recalibrar(self):
        self.estado = "NORMAL"
