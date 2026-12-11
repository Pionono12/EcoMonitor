package monitoreo;

public class monitor {

    public boolean detectarAnomalia(datos_sensor datos) {

        if (datos == null ||
            datos.id_agente == null ||
            datos.timestamp == null ||
            datos.temperatura == null ||
            datos.humedad == null ||
            datos.presion == null) {

            return true;
        }

        if (datos.temperatura < -10 ||
            datos.temperatura > 50) {

            return true;
        }

        if (datos.humedad < 0 ||
            datos.humedad > 100) {

            return true;
        }

        return false;
    }
}
