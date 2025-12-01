const API_URL = window.location.hostname === 'localhost' 
    ? 'http://localhost:3000' 
    : 'https://tu-backend.railway.app'; 
// Estado global de la aplicación
let usuarioLogueado = null;
let carrito = [];

// Inicializar la aplicación
document.addEventListener('DOMContentLoaded', function() {
    cargarProductos();
    verificarSesion();
});

// Cargar productos desde el backend
async function cargarProductos() {
    try {
        const response = await fetch('/api/productos');
        const productos = await response.json();
        mostrarProductos(productos);
    } catch (error) {
        console.error('Error cargando productos:', error);
        mostrarError('Error al cargar los productos');
    }
}

// Mostrar productos en la página
function mostrarProductos(productos) {
    const container = document.getElementById('productos-container');
    container.innerHTML = '';

    productos.forEach(producto => {
        const precioFinal = producto.precio_promocion || producto.precio;
        const enPromocion = producto.precio_promocion !== null;

        const productHTML = `
            <div class="col-lg-3 col-md-4 col-sm-6">
                <div class="card product-card h-100">
                    <div class="position-relative">
                        ${enPromocion ? '<span class="promo-badge">PROMOCIÓN</span>' : ''}
                        <div class="product-image">
                            <i class="fas fa-tshirt"></i>
                        </div>
                    </div>
                    <div class="card-body">
                        <h5 class="card-title">${producto.nombre}</h5>
                        <p class="card-text">${producto.descripcion}</p>
                        <p class="card-text">
                            <small class="text-muted">Equipo: ${producto.equipo}</small><br>
                            <small class="text-muted">Stock: ${producto.stock}</small>
                        </p>
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                ${enPromocion ? 
                                    `<span class="text-danger fw-bold">$${precioFinal.toLocaleString()}</span>
                                     <small class="text-muted text-decoration-line-through ms-2">$${producto.precio.toLocaleString()}</small>` :
                                    `<span class="text-success fw-bold">$${precioFinal.toLocaleString()}</span>`
                                }
                            </div>
                            <button class="btn btn-primary btn-sm" onclick="agregarAlCarrito(${producto.id})">
                                <i class="fas fa-cart-plus"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.innerHTML += productHTML;
    });
}

// Filtrar productos
async function filtrarProductos() {
    const categoria = document.getElementById('categoriaFilter').value;
    const equipo = document.getElementById('equipoFilter').value;
    const soloPromociones = document.getElementById('soloPromociones').checked;

    let url = '/api/productos?';
    const params = [];

    if (categoria) params.push(`categoria=${categoria}`);
    if (equipo) params.push(`equipo=${equipo}`);
    if (soloPromociones) params.push('promociones=true');

    url += params.join('&');

    try {
        const response = await fetch(url);
        const productos = await response.json();
        mostrarProductos(productos);
    } catch (error) {
        console.error('Error filtrando productos:', error);
    }
}

// Mostrar modal de registro
function mostrarRegistro() {
    const loginModal = bootstrap.Modal.getInstance(document.getElementById('loginModal'));
    loginModal.hide();
    
    const registroModal = new bootstrap.Modal(document.getElementById('registroModal'));
    registroModal.show();
}

// Manejar registro
document.getElementById('registroForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const usuario = {
        nombre: document.getElementById('regNombre').value,
        apellido: document.getElementById('regApellido').value,
        email: document.getElementById('regEmail').value,
        password: document.getElementById('regPassword').value,
        documento: document.getElementById('regDocumento').value,
        telefono: '',
        direccion: ''
    };

    try {
        const response = await fetch('/api/registro', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(usuario)
        });

        const data = await response.json();

        if (response.ok) {
            mostrarMensaje('Registro exitoso! Ya puedes iniciar sesión', 'success');
            const registroModal = bootstrap.Modal.getInstance(document.getElementById('registroModal'));
            registroModal.hide();
        } else {
            mostrarMensaje(data.error, 'error');
        }
    } catch (error) {
        console.error('Error en registro:', error);
        mostrarMensaje('Error en el registro', 'error');
    }
});

// Manejar login
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const credenciales = {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
    };

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(credenciales)
        });

        const data = await response.json();

        if (response.ok) {
            usuarioLogueado = data.usuario;
            localStorage.setItem('token', data.token);
            localStorage.setItem('usuario', JSON.stringify(data.usuario));
            
            mostrarMensaje(`Bienvenido ${data.usuario.nombre}!`, 'success');
            const loginModal = bootstrap.Modal.getInstance(document.getElementById('loginModal'));
            loginModal.hide();
            
            actualizarInterfazUsuario();
        } else {
            mostrarMensaje(data.error, 'error');
        }
    } catch (error) {
        console.error('Error en login:', error);
        mostrarMensaje('Error en el login', 'error');
    }
});

// Verificar sesión al cargar la página
function verificarSesion() {
    const token = localStorage.getItem('token');
    const usuario = localStorage.getItem('usuario');
    
    if (token && usuario) {
        usuarioLogueado = JSON.parse(usuario);
        actualizarInterfazUsuario();
    }
}

// Actualizar interfaz según el usuario
function actualizarInterfazUsuario() {
    const navUser = document.querySelector('.navbar-nav');
    
    if (usuarioLogueado) {
        navUser.innerHTML = `
            <a class="nav-link position-relative" href="#" onclick="mostrarCarrito()">
                <i class="fas fa-shopping-cart"></i> Carrito
                <span class="badge bg-primary cart-badge" id="carrito-count">0</span>
            </a>
            <div class="nav-item dropdown">
                <a class="nav-link dropdown-toggle" href="#" role="button" data-bs-toggle="dropdown">
                    <i class="fas fa-user"></i> ${usuarioLogueado.nombre}
                </a>
                <ul class="dropdown-menu">
                    <li><a class="dropdown-item" href="#"><i class="fas fa-user-circle"></i> Mi Perfil</a></li>
                    <li><a class="dropdown-item" href="#"><i class="fas fa-history"></i> Mis Pedidos</a></li>
                    ${usuarioLogueado.rol === 'admin' ? 
                        '<li><a class="dropdown-item" href="#"><i class="fas fa-cog"></i> Panel Admin</a></li>' : ''}
                    <li><hr class="dropdown-divider"></li>
                    <li><a class="dropdown-item text-danger" href="#" onclick="cerrarSesion()"><i class="fas fa-sign-out-alt"></i> Cerrar Sesión</a></li>
                </ul>
            </div>
        `;
    }
}

// Cerrar sesión
function cerrarSesion() {
    usuarioLogueado = null;
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    location.reload();
}

// Agregar producto al carrito
async function agregarAlCarrito(productoId) {
    if (!usuarioLogueado) {
        mostrarMensaje('Debes iniciar sesión para agregar productos al carrito', 'error');
        const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
        loginModal.show();
        return;
    }

    try {
        const response = await fetch('/api/carrito/agregar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                usuarioId: usuarioLogueado.id,
                productoId: productoId,
                cantidad: 1
            })
        });

        const data = await response.json();

        if (response.ok) {
            mostrarMensaje('Producto agregado al carrito', 'success');
            actualizarContadorCarrito();
        } else {
            mostrarMensaje(data.error, 'error');
        }
    } catch (error) {
        console.error('Error agregando al carrito:', error);
        mostrarMensaje('Error al agregar al carrito', 'error');
    }
}

// Actualizar contador del carrito
async function actualizarContadorCarrito() {
    if (!usuarioLogueado) return;

    try {
        const response = await fetch(`/api/carrito/${usuarioLogueado.id}`);
        const items = await response.json();
        
        const totalItems = items.reduce((sum, item) => sum + item.cantidad, 0);
        document.getElementById('carrito-count').textContent = totalItems;
    } catch (error) {
        console.error('Error actualizando carrito:', error);
    }
}

// Mostrar mensajes
function mostrarMensaje(mensaje, tipo) {
    // Crear toast de Bootstrap
    const toastContainer = document.createElement('div');
    toastContainer.innerHTML = `
        <div class="toast align-items-center text-white bg-${tipo === 'success' ? 'success' : 'danger'} border-0" role="alert">
            <div class="d-flex">
                <div class="toast-body">${mensaje}</div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
            </div>
        </div>
    `;
    
    document.body.appendChild(toastContainer);
    const toast = new bootstrap.Toast(toastContainer.querySelector('.toast'));
    toast.show();
    
    // Remover después de mostrar
    toastContainer.addEventListener('hidden.bs.toast', () => {
        toastContainer.remove();
    });
}

// Mostrar error
function mostrarError(mensaje) {
    mostrarMensaje(mensaje, 'error');
}

// Mostrar carrito (función básica por ahora)
function mostrarCarrito() {
    if (!usuarioLogueado) {
        mostrarMensaje('Debes iniciar sesión para ver el carrito', 'error');
        const loginModal = new bootstrap.Modal(document.getElementById('loginModal'));
        loginModal.show();
        return;
    }
    mostrarMensaje('Funcionalidad del carrito en desarrollo', 'info');
}