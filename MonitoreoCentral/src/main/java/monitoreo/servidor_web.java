
package monitoreo;

import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpExchange;
import com.google.gson.Gson;
import java.net.InetSocketAddress;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;

public class servidor_web {

    private final conexion_agente[] agentes;
    private final Gson gson = new Gson();

    public servidor_web(conexion_agente[] agentes) {
        this.agentes = agentes;
    }

    public void iniciar() throws IOException {

        HttpServer servidor = HttpServer.create(
            new InetSocketAddress("127.0.0.1", 8090), 0
        );

        servidor.createContext("/", this::paginaWeb);
        servidor.createContext("/api/agentes", this::obtenerAgentes);
        servidor.createContext("/api/historial", this::obtenerHistorial);
        servidor.createContext("/api/comando", this::procesarComando);

        servidor.start();

        System.out.println(
            "EcoMonitor: http://127.0.0.1:8090"
        );
    }

    private void obtenerAgentes(HttpExchange exchange)
            throws IOException {

        List<Map<String, Object>> lista = new ArrayList<>();

        for (int i = 0; i < agentes.length; i++) {

            Map<String, Object> agente = new HashMap<>();

            agente.put("id", i + 1);
            agente.put("estado", agentes[i].getEstado());
            agente.put("datos", agentes[i].getUltimosDatos());

            lista.add(agente);
        }

        responder(exchange, 200, gson.toJson(lista),
                  "application/json");
    }

    private void obtenerHistorial(HttpExchange exchange)
            throws IOException {

        Path archivo = Paths.get("historial.txt");

        String historial = Files.exists(archivo)
                ? new String(Files.readAllBytes(archivo),
                             StandardCharsets.UTF_8)
                : "";

        responder(exchange, 200, historial, "text/plain");
    }

    private void procesarComando(HttpExchange exchange)
            throws IOException {

        if (!exchange.getRequestMethod().equals("POST")) {

            responder(exchange, 405,
                      "Metodo no permitido", "text/plain");
            return;
        }

        String[] partes = exchange.getRequestURI()
                .getPath().split("/");

        if (partes.length != 5) {

            responder(exchange, 400,
                      "Comando incorrecto", "text/plain");
            return;
        }

        try {

            int id = Integer.parseInt(partes[3]);

            if (id < 1 || id > agentes.length) {
                throw new IllegalArgumentException();
            }

            String comando;

            switch (partes[4]) {

                case "caida":
                    comando = "SIMULAR_CAIDA";
                    break;

                case "anomalia":
                    comando = "SIMULAR_ANOMALIA";
                    break;

                default:
                    throw new IllegalArgumentException();
            }

            boolean enviado =
                agentes[id - 1].enviarComando(comando);

            responder(exchange, enviado ? 200 : 503,
                      enviado ? "Comando enviado"
                              : "Agente no disponible",
                      "text/plain");

        } catch (IllegalArgumentException e) {

            responder(exchange, 400,
                      "Solicitud incorrecta", "text/plain");
        }
    }

    private void paginaWeb(HttpExchange exchange)
            throws IOException {

        String ruta = exchange.getRequestURI().getPath();
        String archivo;
        String tipo;


        switch (ruta) {

            case "/":
            case "/index.html":
                archivo = "/web/index.html";
                tipo = "text/html";
                break;

            case "/style.css":
                archivo = "/web/style.css";
                tipo = "text/css";
                break;

            case "/app.js":
                archivo = "/web/app.js";
                tipo = "application/javascript";
                break;

            default:
                responder(exchange, 404,
                          "Archivo no encontrado", "text/plain");
                return;
        }


        try (InputStream entrada =
                getClass().getResourceAsStream(archivo)) {

            if (entrada == null) {

                responder(exchange, 404,
                          "Archivo no encontrado: " + archivo,
                          "text/plain");
                return;
            }

            String contenido = new String(
                entrada.readAllBytes(), StandardCharsets.UTF_8
            );

            responder(exchange, 200, contenido, tipo);
        }
    }
    

    private void responder(HttpExchange exchange,
                           int codigo,
                           String contenido,
                           String tipo) throws IOException {

        byte[] bytes = contenido.getBytes(StandardCharsets.UTF_8);

        exchange.getResponseHeaders().set(
            "Content-Type", tipo + "; charset=UTF-8"
        );

        exchange.getResponseHeaders().set(
            "Cache-Control", "no-store"
        );

        exchange.sendResponseHeaders(codigo, bytes.length);

        try (OutputStream salida = exchange.getResponseBody()) {
            salida.write(bytes);
        }
    }
}
