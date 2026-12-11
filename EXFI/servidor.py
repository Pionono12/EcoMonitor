import socket
import json
import select
import time


class ServidorTCP:

    def __init__(self, agente, puerto):
        self.agente = agente
        self.host = "127.0.0.1"
        self.puerto = puerto

    def iniciar(self):

        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as servidor:

            servidor.bind((self.host, self.puerto))
            servidor.listen(1)

            print(f"Servidor iniciado en puerto {self.puerto}")
            print("Esperando conexion de Java...")

            while True:
                conexion, direccion = servidor.accept()

                print(f"Cliente conectado: {direccion}")

                with conexion:
                    try:
                        self.atender_cliente(conexion)
                    except OSError:
                        print("Conexion interrumpida")

                print("Esperando nueva conexion...")

    def atender_cliente(self, conexion):

        buffer = b""
        siguiente_envio = time.monotonic()

        while True:

            disponibles, _, _ = select.select(
                [conexion], [], [], 0.2
            )

            if disponibles:
                mensaje = conexion.recv(4096)

                if not mensaje:
                    break

                buffer += mensaje

                while b"\n" in buffer:
                    linea, buffer = buffer.split(b"\n", 1)

                    comando = linea.decode("utf-8").strip()
                    self.procesar_comando(comando)

            if time.monotonic() >= siguiente_envio:

                datos = self.agente.obtener_datos()

                if datos is not None:
                    mensaje = json.dumps(datos) + "\n"
                    conexion.sendall(mensaje.encode("utf-8"))

                    print("Datos enviados:", datos)

                siguiente_envio = time.monotonic() + 2

    def procesar_comando(self, comando):

        print("Comando recibido:", comando)

        if comando == "SIMULAR_CAIDA":
            self.agente.simular_caida()

        elif comando == "SIMULAR_ANOMALIA":
            self.agente.simular_anomalia()

        elif comando == "REACTIVAR":
            self.agente.reactivar()

        elif comando == "RECALIBRAR":
            self.agente.recalibrar()

        else:
            print("Comando desconocido")

        print("Estado actual:", self.agente.estado)
