-- Crear base de datos
CREATE DATABASE tienda_deportiva;

-- Tabla de usuarios
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    documento VARCHAR(20) UNIQUE NOT NULL,
    telefono VARCHAR(15),
    direccion TEXT,
    rol VARCHAR(20) DEFAULT 'cliente',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    activo BOOLEAN DEFAULT true
);

-- Tabla de categorías
CREATE TABLE categorias (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT
);

-- Tabla de productos
CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    precio_promocion DECIMAL(10,2),
    stock INTEGER NOT NULL,
    categoria_id INTEGER REFERENCES categorias(id),
    equipo VARCHAR(100),
    imagen_url VARCHAR(500),
    destacado BOOLEAN DEFAULT false,
    en_promocion BOOLEAN DEFAULT false,
    activo BOOLEAN DEFAULT true
);

-- Tabla de carrito
CREATE TABLE carrito (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    producto_id INTEGER REFERENCES productos(id),
    cantidad INTEGER NOT NULL,
    fecha_agregado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de pedidos
CREATE TABLE pedidos (
    id SERIAL PRIMARY KEY,
    usuario_id INTEGER REFERENCES usuarios(id),
    total DECIMAL(10,2) NOT NULL,
    estado VARCHAR(50) DEFAULT 'pendiente',
    fecha_pedido TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    direccion_envio TEXT,
    metodo_pago VARCHAR(50)
);

-- Tabla de detalles del pedido
CREATE TABLE detalles_pedido (
    id SERIAL PRIMARY KEY,
    pedido_id INTEGER REFERENCES pedidos(id),
    producto_id INTEGER REFERENCES productos(id),
    cantidad INTEGER NOT NULL,
    precio DECIMAL(10,2) NOT NULL
);

-- Insertar categorías
INSERT INTO categorias (nombre, descripcion) VALUES 
('Camisetas', 'Camisetas oficiales de equipos de fútbol'),
('Balones', 'Balones de fútbol profesionales'),
('Canilleras', 'Protectores para tibia'),
('Zapatos', 'Calzado deportivo'),
('Accesorios', 'Accesorios deportivos varios');

-- Insertar productos de ejemplo
INSERT INTO productos (nombre, descripcion, precio, precio_promocion, stock, categoria_id, equipo, destacado, en_promocion) VALUES 
('Camiseta Colombia 2024', 'Camiseta oficial selección Colombia temporada 2024', 120000, 99900, 50, 1, 'Colombia', true, true),
('Camiseta Real Madrid', 'Camiseta local Real Madrid 2023/2024', 150000, NULL, 30, 1, 'Real Madrid', true, false),
('Balón Nike Premier', 'Balón oficial FIFA Quality Pro', 89000, 75000, 25, 2, 'General', false, true),
('Canilleras Nike Mercurial', 'Canilleras profesionales de protección', 45000, NULL, 40, 3, 'General', false, false);