# EcoMonitor

Proyecto académico de monitoreo ambiental distribuido. Tres agentes Python simulan lecturas de temperatura, humedad y presión. El servidor Java recibe las mediciones y las muestra en un panel web que permite simular fallos y consultar o exportar el historial.

**[Abrir la demo en vivo](http://35.226.35.22/)**

En **Resumen general** puedes ver las lecturas de los últimos 40 segundos. En **Agentes** puedes consultar las mediciones de cada agente y probar una caída o una anomalía simulada.

## Componentes

| Componente | Ubicación | Función |
| --- | --- | --- |
| Agentes Python | [`EXFI/`](EXFI/) | Generan lecturas y las envían por TCP en los puertos 5001, 5002 y 5003. |
| Servidor Java | [`MonitoreoCentral/`](MonitoreoCentral/) | Recibe las mediciones, supervisa los agentes y sirve la API y el panel por el puerto local 8090. |
| Panel web | [`src/main/resources/web/`](MonitoreoCentral/src/main/resources/web/) | Muestra mediciones, gráficas y eventos en el navegador. |

## Despliegue

La demo se ejecuta en una VM de Google Cloud. Nginx reenvía las peticiones del navegador al servidor Java local. Java y los tres agentes se ejecutan como servicios de systemd configurados para arrancar con la VM.

Las lecturas incluyen una marca de tiempo en UTC para que el navegador ubique cada punto en la gráfica aunque el servidor y el usuario estén en zonas horarias distintas.

## Ejecutar en local

Se requiere Python 3, JDK 21 y Maven. Desde la raíz del repositorio, ejecuta cada línea en una terminal independiente. En Linux, usa `python3` si tu sistema no reconoce `python`.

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

Abre [el panel local](http://127.0.0.1:8090/) en el navegador.
