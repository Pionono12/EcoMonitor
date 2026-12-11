package monitoreo;

public class autoadministracion {

    private int anomaliasConsecutivas = 0;

    public String evaluar(boolean anomalia) {

        if (anomalia) {

            anomaliasConsecutivas++;

            if (anomaliasConsecutivas >= 3) {

                anomaliasConsecutivas = 0;

                return "RECALIBRAR";
            }

        } else {

            anomaliasConsecutivas = 0;
        }

        return null;
    }

    public String detectarCaida() {

        anomaliasConsecutivas = 0;

        return "REACTIVAR";
    }
}
