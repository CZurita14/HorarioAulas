# Integración automática de horarios por JSON

Permite que el sistema que genera el reporte **USO DE AULAS** envíe los
horarios directamente, sin pasar por PDF ni por el panel de administración.
Cuando un horario cambia, se envía el JSON y la app lo muestra de inmediato
(lee la base de datos en cada visita; no hay que volver a publicar el sitio).

Requiere `DATA_SOURCE=bd` y la variable `INTEGRACION_API_KEY` en el servidor.

## Archivos de esta carpeta

| Archivo | Para qué |
|---|---|
| `horarios.schema.json` | Formato oficial (JSON Schema 2020-12). Validar contra esto antes de enviar. |
| `ejemplo_B8.json` | Ejemplo real: aula B8 (`MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN B8 - 62`), periodo B26. |
| `ejemplo_quito.json` | Ejemplo con dos aulas de Quito (QT-A1 con clases y QT-LAB-SALUDMEN vacía). |
| `mapeo_aulas.csv` | Tabla de equivalencias: ID del sistema de reportes ↔ código de QR. |
| `001_integracion_json.sql` | Migración: columnas nuevas + carga de la tabla de equivalencias. |
| `002_campus_eugenio_espejo.sql` | Crea el campus Eugenio Espejo (Quito) y sus 148 aulas, ya enlazadas a su ID de reportes. |

## Puesta en marcha (una sola vez)

1. Aplicar la migración sobre la base que ya está en el servidor (se puede
   repetir sin problema; no toca ningún horario):

   ```bash
   docker compose exec -T postgres psql -U horarios -d horarios_aulas -v ON_ERROR_STOP=1 < back/db/integracion/001_integracion_json.sql
   docker compose exec -T postgres psql -U horarios -d horarios_aulas -v ON_ERROR_STOP=1 < back/db/integracion/002_campus_eugenio_espejo.sql
   ```

2. Generar una clave y ponerla en el `.env` del servidor:

   ```bash
   openssl rand -hex 32        # copiar el resultado en INTEGRACION_API_KEY=
   docker compose up -d api    # reiniciar la API para que tome la clave
   ```

3. Entregar la clave **solo** al equipo del sistema de reportes.

## Formato

```json
{
  "version": 1,
  "origen": "Reporte USO DE AULAS",
  "periodo": "B26",
  "generadoEn": "2026-11-26T13:30:50-05:00",
  "aulas": [
    {
      "idOrigen": 62,
      "nombre": "MATRIZ - AGR - LABORATORIO DE COMPUTACIÓN B8",
      "capacidad": 40,
      "sesiones": [
        { "dia": "lunes", "horaInicio": "09:30", "horaFin": "11:29",
          "carrera": "INGENIERIA INDUSTRIAL", "materia": "ELECTIVA I",
          "docente": "FERNANDO DAVID SAA TAPIA", "modalidad": "TEORIA",
          "nivel": "1RO", "paralelo": "01" }
      ]
    }
  ]
}
```

- **`idOrigen`** (obligatorio): el número al final del selector de aulas del
  sistema de reportes (`MATRIZ - AGR - AULA A1 - 37` → `37`).
- `codigo` y `campus` son opcionales; si vienen, deben coincidir con los del
  aula o esa aula se rechaza.
- `dia` en minúsculas y sin tildes; horas en 24 h `HH:MM`.
- `docente` sin la modalidad; sin docente asignado → `POR DEFINIR`.
  `nivel` y `paralelo` solo el valor (`1RO`, `01`).
- `capacidad` opcional: si no viene, se conserva la actual.
- Las sesiones pueden venir hora por hora, repetidas o apiladas: el servidor
  las une en bloques continuos por clase.

## Reglas de aplicación

- Cada aula incluida **reemplaza por completo** su horario, en su propia
  transacción. Las aulas que no vienen en el envío no se tocan.
  Un aula con `"sesiones": []` queda sin clases.
- Un `idOrigen` que no está en la tabla **no crea ningún aula**: se
  responde como `desconocida`.
- Un envío idéntico al último aplicado no reescribe nada (`sin_cambios`).
- Un envío con `generadoEn` más viejo que el último aplicado se ignora
  (`obsoleta`).
- Si el JSON no cumple el formato, no se aplica nada y se devuelve la lista
  de errores.
- Una edición manual desde el panel admin hace que el próximo envío
  automático se vuelva a aplicar aunque sea idéntico.

## Envío

```bash
curl -X POST https://horarios.indoamerica.edu.ec/api/integracion/horarios \
  -H "Content-Type: application/json" \
  -H "X-Api-Key: <INTEGRACION_API_KEY>" \
  --data-binary @horarios.json
```

Respuesta (HTTP 200):

```json
{
  "periodo": "B26",
  "generadoEn": "2026-11-26T13:30:50-05:00",
  "resumen": { "actualizadas": 1, "sin_cambios": 0, "obsoletas": 0,
               "desconocidas": 0, "rechazadas": 0, "errores": 0 },
  "aulas": [ { "idOrigen": 62, "codigo": "B8", "estado": "actualizada", "bloques": 23, "detalle": null } ]
}
```

| HTTP | Significado |
|---|---|
| 200 | Envío procesado; revisar `estado` de cada aula. |
| 400 | JSON mal formado o fuera de formato (no se aplicó nada; ver `errores`). |
| 401 | Falta la cabecera `X-Api-Key` o es incorrecta. |
| 413 | El envío supera 20 MB (las 214 aulas completas pesan ~5 MB). |
| 503 | Integración apagada (sin `INTEGRACION_API_KEY` o con `DATA_SOURCE=archivo`). |

Consulta de control: `GET /api/integracion/estado` (misma cabecera) devuelve
cada aula con su `idOrigen`, cantidad de bloques y fecha del último envío
aplicado.

## Tabla de equivalencias

214 aulas mapeadas (38 Manuela Sáenz, 17 Simón Bolívar, 11 Sede Latacunga,
148 Eugenio Espejo). Las de Quito llevan el prefijo `QT-` en su código de QR
(ej. `QUITO - AULA A1 - 116` → `QT-A1`). No se cargaron Santa Lucía (sede
no habilitada), las unidades médicas externas, VIRTUAL, NEXUS ACADÉMICO ni
"QUITO - 20": un envío con esos IDs responde `desconocida` y no crea nada.
Seis están marcadas **POR CONFIRMAR** en `001_integracion_json.sql` porque el
selector tiene más de una opción con ese nombre: B4, B5, B6, B9, D8, D9.

Para mapear un aula nueva (después de crearla con su QR):

```sql
UPDATE aula SET id_origen = <ID del sistema de reportes> WHERE codigo_qr = '<codigo>';
```

## Pruebas

```bash
cd back/server && npm test
```
