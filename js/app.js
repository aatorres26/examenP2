// ---------- Datos del grafo ----------
let nodos = [];      // {id, nombre}
let conexiones = []; // {a, b, km}  (no dirigidas)
let siguienteId = 1;
let pendiente = null; // conexión repetida que espera confirmación

const $ = id => document.getElementById(id);
const nombreDe = id => nodos.find(n => n.id === id).nombre;
const buscar = (a, b) => conexiones.find(c => (c.a === a && c.b === b) || (c.a === b && c.b === a));
// Ignora mayúsculas, tildes y espacios repetidos al comparar nombres
const normalizar = t => t.trim().replace(/\s+/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const kmValido = v => Number.isFinite(v) && v > 0;
const formato = km => `${+km.toFixed(2)} km`;

function mensaje(id, texto, error = false) {
  $(id).textContent = texto;
  $(id).classList.toggle("text-danger", error);
  $(id).classList.toggle("text-success", !error);
}

// ---------- Interfaz ----------
function llenarSelect(select, textoVacio) {
  const actual = select.value;
  select.replaceChildren(new Option(textoVacio, ""), ...nodos.map(n => new Option(n.nombre, n.id)));
  if (nodos.some(n => String(n.id) === actual)) select.value = actual;
}

// Impide elegir la misma ciudad en los dos selectores de un par
function bloquearRepetido(x, y) {
  for (const [uno, otro] of [[x, y], [y, x]])
    for (const op of $(uno).options) op.disabled = op.value !== "" && op.value === $(otro).value;
}

// Crea una tabla usando textContent (evita inyectar HTML)
function pintarTabla(tabla, titulos, filas, vacio) {
  tabla.replaceChildren();
  if (!filas.length) { tabla.insertRow().insertCell().textContent = vacio; return; }
  const cabecera = tabla.insertRow();
  titulos.forEach(t => cabecera.appendChild(document.createElement("th")).textContent = t);
  filas.forEach(({ celdas, eliminar }) => {
    const fila = tabla.insertRow();
    celdas.forEach(c => fila.insertCell().textContent = c);
    if (eliminar) {
      const boton = document.createElement("button");
      boton.textContent = "Eliminar";
      boton.className = "btn btn-sm btn-outline-danger";
      boton.onclick = eliminar;
      fila.insertCell().appendChild(boton);
    }
  });
}

// Redibuja todo después de cualquier cambio
function actualizar() {
  llenarSelect($("vecino"), "Sin conexión por ahora");
  ["origen", "destino", "inicio", "fin"].forEach(id => llenarSelect($(id), "Selecciona una ciudad"));
  bloquearRepetido("origen", "destino");
  bloquearRepetido("inicio", "fin");

  const habilitado = nodos.length >= 2;
  $("nav2").disabled = !habilitado;
  $("aviso").hidden = habilitado;
  ["origen", "destino", "distancia", "btnConexion"].forEach(id => $(id).disabled = !habilitado);
  if (!habilitado) mostrar(1);

  pintarTabla($("tablaNodos"), ["Nombre", ""], nodos.map(n => ({
    celdas: [n.nombre],
    eliminar: () => {
      nodos = nodos.filter(x => x.id !== n.id);
      conexiones = conexiones.filter(c => c.a !== n.id && c.b !== n.id);
      actualizar();
    }
  })), "Aún no hay ciudades.");

  document.querySelectorAll(".conexiones").forEach((tabla, i) =>
    pintarTabla(tabla, ["Entre", "Y", "Distancia", ...(i === 0 ? [""] : [])], conexiones.map(c => ({
      celdas: [nombreDe(c.a), nombreDe(c.b), formato(c.km)],
      eliminar: i === 0 ? () => { conexiones = conexiones.filter(x => x !== c); actualizar(); } : null
    })), "Aún no hay conexiones."));

  $("lista").replaceChildren(...nodos.map(n =>
    Object.assign(document.createElement("li"), { textContent: n.nombre, className: "list-group-item" })));

  // Los datos cambiaron: se descartan resultados y confirmaciones anteriores
  $("directa").textContent = $("mejor").textContent = "—";
  pendiente = null;
  $("btnActualizar").hidden = true;
}

function mostrar(numero) {
  $("pantalla1").hidden = numero !== 1;
  $("pantalla2").hidden = numero !== 2;
  [1, 2].forEach(n => {
    $("nav" + n).classList.toggle("active", n === numero);
    $("nav" + n).toggleAttribute("aria-current", n === numero);
  });
}
$("nav1").onclick = () => mostrar(1);
$("nav2").onclick = () => mostrar(2);

// ---------- Registro ----------
$("formNodo").onsubmit = e => {
  e.preventDefault();
  const nombre = $("nombre").value.trim().replace(/\s+/g, " ");
  const vecino = Number($("vecino").value);
  const km = Number($("distNueva").value);

  if (!nombre) return mensaje("msgNodo", "Escribe el nombre de la dirección.", true);
  if (nodos.some(n => normalizar(n.nombre) === normalizar(nombre)))
    return mensaje("msgNodo", "Esa dirección ya está registrada.", true);
  if (vecino && !kmValido(km)) return mensaje("msgNodo", "Ingresa una distancia mayor a 0.", true);
  if (!vecino && ($("distNueva").value || $("distNueva").validity.badInput))
    return mensaje("msgNodo", "Elige la ciudad a la que corresponde esa distancia.", true);

  const id = siguienteId++;
  nodos.push({ id, nombre });
  if (vecino) conexiones.push({ a: vecino, b: id, km });
  e.target.reset();
  actualizar();
  mensaje("msgNodo", `Dirección "${nombre}" guardada.`);
};

$("formConexion").onsubmit = e => {
  e.preventDefault();
  const a = Number($("origen").value), b = Number($("destino").value);
  const km = Number($("distancia").value);
  pendiente = null;
  $("btnActualizar").hidden = true;

  if (!a || !b) return mensaje("msgConexion", "Selecciona origen y destino.", true);
  if (a === b) return mensaje("msgConexion", "Origen y destino deben ser distintos.", true);
  if (!kmValido(km)) return mensaje("msgConexion", "Ingresa una distancia mayor a 0.", true);

  const existente = buscar(a, b);
  if (existente) {
    pendiente = { conexion: existente, km };
    $("btnActualizar").hidden = false;
    return mensaje("msgConexion", `Esa conexión ya existe con ${formato(existente.km)}. Pulsa "Actualizar distancia" para cambiarla.`, true);
  }
  conexiones.push({ a, b, km });
  e.target.reset();
  actualizar();
  mensaje("msgConexion", "Conexión agregada.");
};

$("btnActualizar").onclick = () => {
  pendiente.conexion.km = pendiente.km;
  $("formConexion").reset();
  actualizar();
  mensaje("msgConexion", "Distancia actualizada.");
};

// Si se edita el formulario, la confirmación pendiente deja de valer
$("formConexion").oninput = () => {
  pendiente = null;
  $("btnActualizar").hidden = true;
  mensaje("msgConexion", "");
  bloquearRepetido("origen", "destino");
};

// ---------- Algoritmo de Dijkstra ----------
function dijkstra(inicio, fin) {
  const dist = new Map(nodos.map(n => [n.id, Infinity]));
  const previo = new Map();
  const porVisitar = new Set(dist.keys());
  dist.set(inicio, 0);

  while (porVisitar.size) {
    // 1. Tomar el nodo pendiente más cercano
    let u = null;
    for (const id of porVisitar) if (u === null || dist.get(id) < dist.get(u)) u = id;
    if (u === fin || dist.get(u) === Infinity) break;
    porVisitar.delete(u);

    // 2. Mejorar la distancia de sus vecinos
    for (const c of conexiones) {
      const v = c.a === u ? c.b : c.b === u ? c.a : null;
      if (v !== null && dist.get(u) + c.km < dist.get(v)) {
        dist.set(v, dist.get(u) + c.km);
        previo.set(v, u);
      }
    }
  }
  if (dist.get(fin) === Infinity) return null; // grafo desconexo

  // 3. Reconstruir el camino desde el final
  const camino = [fin];
  while (camino[0] !== inicio) camino.unshift(previo.get(camino[0]));
  return { camino, km: dist.get(fin) };
}

$("formRuta").oninput = () => {
  bloquearRepetido("inicio", "fin");
  $("directa").textContent = $("mejor").textContent = "—";
  $("msgRuta").textContent = "";
};

$("formRuta").onsubmit = e => {
  e.preventDefault();
  const a = Number($("inicio").value), b = Number($("fin").value);
  $("msgRuta").textContent = !a || !b ? "Selecciona el inicio y el destino."
    : a === b ? "El inicio y el destino deben ser distintos." : "";
  if ($("msgRuta").textContent) return;

  const directa = buscar(a, b);
  $("directa").textContent = directa
    ? `Sí existe: ${nombreDe(a)} → ${nombreDe(b)}, ${formato(directa.km)}.`
    : "No existe conexión directa.";

  const ruta = dijkstra(a, b);
  $("mejor").textContent = ruta
    ? `${ruta.camino.map(nombreDe).join(" → ")}. Total: ${formato(ruta.km)}.`
    : "No hay ruta disponible entre estas ciudades.";
};

actualizar();
