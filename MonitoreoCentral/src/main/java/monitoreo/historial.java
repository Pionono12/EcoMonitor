package monitoreo;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

public class historial {

    public static synchronized void registrar(String evento) {

        String fecha = LocalDateTime.now().format(
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss")
        );

        String registro = "[" + fecha + "] " + evento;

        System.out.println(registro);

        try {

            Files.write(
                Paths.get("historial.txt"),
                (registro + System.lineSeparator())
                    .getBytes(StandardCharsets.UTF_8),
                StandardOpenOption.CREATE,
                StandardOpenOption.APPEND
            );

        } catch (IOException e) {

            System.out.println(
                "Error al guardar historial: " + e.getMessage()
            );
        }
    }
}
