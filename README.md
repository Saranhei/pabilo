# Pabilo

Un pomodoro con velas. Armás una vela en 3D, le ponés un propósito y un tiempo total, y se va gastando mientras te concentrás. Cuando se termina, el frasco vacío queda en tu estante con un sello.

**Usarla:** <https://saranhei.github.io/pabilo/>

![Vela encendida](docs/encendida.jpg)

## Instalarla

| Dónde | Cómo |
|---|---|
| iPhone y iPad | En Safari: Compartir, *Agregar a pantalla de inicio* |
| Android | En Chrome: menú ⋮, *Instalar app* |
| Computadora | Chrome o Edge: el ícono de instalar en la barra de direcciones. Mac con Safari: *Archivo, Agregar al Dock* |

Instalada, abre sin internet. En iPhone y iPad conviene instalarla también por otro motivo: Safari puede borrar los datos de las páginas que no abrís durante una semana.

Las velas se guardan **solo en ese dispositivo**. Para pasarlas a otro: *Ajustes, Guardar una copia* en uno y *Abrir una copia* en el otro.

## Desarrollo

Necesita Node 22 o más nuevo.

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # reloj, validación y sonidos
npm run build    # deja la app lista en dist/
npm run e2e      # recorrido en un navegador real; ver tests/e2e.mjs
```

Cada push a `main` corre las pruebas y publica (`.github/workflows/pages.yml`).

## Documentación

- [Casos de uso](docs/CASOS_DE_USO.md): qué se puede hacer y qué pasa en los casos raros.
- [Arquitectura](docs/ARQUITECTURA.md): cómo está hecho y cómo sumar frascos, moldes, stickers o sonidos.
- [Seguridad](docs/SEGURIDAD.md): qué datos hay, dónde están y qué protege la app.
