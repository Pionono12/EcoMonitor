package monitoreo;

import java.net.Socket;
import java.net.SocketTimeoutException;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.io.IOException;
import com.google.gson.Gson;
import com.google.gson.JsonSyntaxException;

public class conexion_agente implements Runnable {

    private final int id;
    private final String host;
    private final int puerto;

    private final Gson gson = new Gson();
    private final monitor monitor = new monitor();

    private final autoadministracion auto =
            new autoadministracion();

    private volatile PrintWriter salida;
    private volatile datos_sensor ultimosDatos;
    private volatile String estado = "ESPERANDO";

    public datos_sensor getUltimosDatos() {
    return ultimosDatos;
    }

    public String getEstado() {
    return estado;
    }
    

    public conexion_agente(int id, String host, int puerto) {

        this.id = id;
        this.host = host;
        this.puerto = puerto;
    }

    public synchronized boolean enviarComando(String comando) {

        if (salida != null) {

            salida.println(comando);

            if (!salida.checkError()) {

                historial.registrar(
                    "[COMANDO] Agente " + id + ": " + comando
                );

                return true;
            }
        }

        historial.registrar("No se pudo enviar el comando al agente " + id);

        return false;
    }
    @Override
    public void run() {

     while (!Thread.currentThread().isInterrupted()) {

        auto.evaluar(false);

        conectarUnaVez();

        ultimosDatos = null;
        estado = "DESCONECTADO";

        System.out.println(
            "[RECONEXION] Agente " + id +
            " - Nuevo intento en 2 segundos"
        );

        try {

            Thread.sleep(2000);

        } catch (InterruptedException e) {

            Thread.currentThread().interrupt();
            break;
        }
    }
}
    
    private void conectarUnaVez() {

        try (
            Socket socket = new Socket(host, puerto);

            BufferedReader entrada = new BufferedReader(
                new InputStreamReader(socket.getInputStream())
            );

            PrintWriter escritor = new PrintWriter(
                socket.getOutputStream(), true
            )
        ) {

            salida = escritor;
            estado = "CONECTADO";

            socket.setSoTimeout(5000);

            boolean recuperacionPendiente = false;

            historial.registrar("Agente " + id + " conectado");

            while (true) {

                try {

                    String mensaje = entrada.readLine();

                    if (mensaje == null) {
                        break;
                    }

                    datos_sensor datos = null;

                    try {

                        datos = gson.fromJson(
                            mensaje, datos_sensor.class
                        );

                    } catch (JsonSyntaxException e) {

                        historial.registrar("[ERROR] JSON incorrecto");
                    }

                    boolean anomalia =monitor.detectarAnomalia(datos);
                    
                    ultimosDatos = datos;
                    estado = anomalia ? "ANOMALO" : "NORMAL";

                    if (anomalia) {

                        historial.registrar(
                            "[ALERTA] Agente " + id + 
                            " presenta datos anomalos"
                        );

                    } else {

                        if (recuperacionPendiente) {

                            historial.registrar(
                                "[RECUPERADO] Agente " + id
                            );

                            recuperacionPendiente = false;
                        }

                        System.out.println(
                            "[NORMAL] Agente " + id +
                            " | Temperatura: " + datos.temperatura +
                            " | Humedad: " + datos.humedad +
                            " | Presion: " + datos.presion
                        );
                    }

                    String accion = auto.evaluar(anomalia);

                    if (accion != null) {

                        historial.registrar(
                            "[DIAGNOSTICO] Posible sensor defectuoso: " + id
                        );

                        if (enviarComando(accion)) {
                            recuperacionPendiente = true;
                        }
                    }

                } catch (SocketTimeoutException e) {
                    
                    estado = "INACTIVO";

                    historial.registrar(
                        "[ALERTA] Agente " + id +
                        " no responde desde hace 5 segundos"
                    );

                    historial.registrar(
                        "[DIAGNOSTICO] Posible agente inactivo"
                    );

                    if (enviarComando(auto.detectarCaida())) {
                        recuperacionPendiente = true;
                    }
                }
            }

        } catch (IOException e) {

            historial.registrar(
                "[ERROR] Agente " + id + ": " + e.getMessage()
            );

        } finally {

            salida = null;
            estado = "DESCONECTADO";

            historial.registrar(
                "[DESCONECTADO] Agente " + id
            );
        }
    }
}
