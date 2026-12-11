package monitoreo;

import java.io.IOException;

public class main {

    public static void main(String[] args) throws IOException {

        conexion_agente[] agentes = new conexion_agente[3];

        for (int i = 0; i < 3; i++) {

            agentes[i] = new conexion_agente(
                i + 1,
                "127.0.0.1",
                5001 + i
            );

            new Thread(agentes[i]).start();
        }

        servidor_web web = new servidor_web(agentes);

        web.iniciar();
    }
}
