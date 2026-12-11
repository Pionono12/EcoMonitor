# EcoMonitor

Proyecto académico de monitoreo ambiental distribuido. Tres agentes Python simulan lecturas de temperatura, humedad y presión. El servidor Java recibe las mediciones y las muestra en un panel web. El panel permite simular fallos y consultar o exportar el historial de eventos.

## Ejecutar en local

Se requiere Python 3, JDK 21 y Maven. Desde la raíz del repositorio, inicia cada agente en una terminal independiente:

```sh
python EXFI/main.py --id 1 --puerto 5001
python EXFI/main.py --id 2 --puerto 5002
python EXFI/main.py --id 3 --puerto 5003
```

En otra terminal, inicia el servidor central:

```sh
cd MonitoreoCentral
mvn compile exec:java -Dexec.mainClass=monitoreo.main
```

Abre http://127.0.0.1:8090 en el navegador.
