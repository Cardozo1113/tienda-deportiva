const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configuración de PostgreSQL
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://usuario:password@localhost:5432/tienda_deportiva'
});

// Validaciones de contraseña
function validarPassword(password) {
    const regex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    return regex.test(password);
}

// Validaciones de nombre
function validarNombre(nombre, apellido) {
    // No letras repetidas más de 2 veces consecutivas
    const regexRepetidas = /(.)\1{2,}/;
    // No mismo nombre y apellido
    const mismoNombre = nombre.toLowerCase() === apellido.toLowerCase();
    
    return !regexRepetidas.test(nombre) && !regexRepetidas.test(apellido) && !mismoNombre;
}

// RUTAS DE AUTENTICACIÓN
app.post('/api/registro', async (req, res) => {
    const { nombre, apellido, email, password, documento, telefono, direccion } = req.body;

    try {
        // Validaciones
        if (!validarPassword(password)) {
            return res.status(400).json({ 
                error: 'La contraseña debe tener al menos 8 caracteres, una mayúscula, un número y un carácter especial' 
            });
        }

        if (!validarNombre(nombre, apellido)) {
            return res.status(400).json({ 
                error: 'El nombre y apellido no pueden tener letras repetidas más de 2 veces consecutivas ni ser iguales' 
            });
        }

        // Verificar si el usuario ya existe
        const usuarioExistente = await pool.query(
            'SELECT * FROM usuarios WHERE email = $1 OR documento = $2',
            [email, documento]
        );

        if (usuarioExistente.rows.length > 0) {
            return res.status(400).json({ error: 'El usuario ya existe' });
        }

        // Hash de la contraseña
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insertar usuario
        const result = await pool.query(
            `INSERT INTO usuarios (nombre, apellido, email, password, documento, telefono, direccion) 
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, nombre, email, rol`,
            [nombre, apellido, email, hashedPassword, documento, telefono, direccion]
        );

        // Generar token
        const token = jwt.sign(
            { userId: result.rows[0].id, rol: result.rows[0].rol },
            process.env.JWT_SECRET || 'secreto_tienda',
            { expiresIn: '24h' }
        );

        res.json({
            mensaje: 'Usuario registrado exitosamente',
            usuario: result.rows[0],
            token
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const result = await pool.query(
            'SELECT * FROM usuarios WHERE email = $1 AND activo = true',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(400).json({ error: 'Credenciales inválidas' });
        }

        const usuario = result.rows[0];
        const passwordValida = await bcrypt.compare(password, usuario.password);

        if (!passwordValida) {
            return res.status(400).json({ error: 'Credenciales inválidas' });
        }

        const token = jwt.sign(
            { userId: usuario.id, rol: usuario.rol },
            process.env.JWT_SECRET || 'secreto_tienda',
            { expiresIn: '24h' }
        );

        res.json({
            mensaje: 'Login exitoso',
            usuario: {
                id: usuario.id,
                nombre: usuario.nombre,
                email: usuario.email,
                rol: usuario.rol
            },
            token
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// RUTAS DE PRODUCTOS
app.get('/api/productos', async (req, res) => {
    try {
        const { categoria, equipo, promociones } = req.query;
        
        let query = `
            SELECT p.*, c.nombre as categoria_nombre 
            FROM productos p 
            LEFT JOIN categorias c ON p.categoria_id = c.id 
            WHERE p.activo = true
        `;
        let params = [];
        let paramCount = 0;

        if (categoria) {
            paramCount++;
            query += ` AND c.nombre = $${paramCount}`;
            params.push(categoria);
        }

        if (equipo) {
            paramCount++;
            query += ` AND p.equipo = $${paramCount}`;
            params.push(equipo);
        }

        if (promociones === 'true') {
            query += ` AND p.en_promocion = true`;
        }

        const result = await pool.query(query, params);
        res.json(result.rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// RUTAS DEL CARRITO
app.get('/api/carrito/:usuarioId', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT c.*, p.nombre, p.precio, p.precio_promocion, p.stock, p.imagen_url 
             FROM carrito c 
             JOIN productos p ON c.producto_id = p.id 
             WHERE c.usuario_id = $1`,
            [req.params.usuarioId]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.post('/api/carrito/agregar', async (req, res) => {
    const { usuarioId, productoId, cantidad } = req.body;

    try {
        // Verificar stock
        const producto = await pool.query(
            'SELECT stock FROM productos WHERE id = $1',
            [productoId]
        );

        if (producto.rows.length === 0 || producto.rows[0].stock < cantidad) {
            return res.status(400).json({ error: 'Stock insuficiente' });
        }

        // Verificar límite de 7 productos
        const carritoActual = await pool.query(
            'SELECT SUM(cantidad) as total FROM carrito WHERE usuario_id = $1',
            [usuarioId]
        );

        const totalEnCarrito = parseInt(carritoActual.rows[0].total) || 0;
        if (totalEnCarrito + cantidad > 7) {
            return res.status(400).json({ error: 'Límite de 7 productos en el carrito' });
        }

        // Agregar al carrito
        await pool.query(
            `INSERT INTO carrito (usuario_id, producto_id, cantidad) 
             VALUES ($1, $2, $3) 
             ON CONFLICT (usuario_id, producto_id) 
             DO UPDATE SET cantidad = carrito.cantidad + $3`,
            [usuarioId, productoId, cantidad]
        );

        res.json({ mensaje: 'Producto agregado al carrito' });

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// RUTAS DE PEDIDOS
app.post('/api/pedidos/crear', async (req, res) => {
    const { usuarioId, direccionEnvío, metodoPago } = req.body;

    try {
        await pool.query('BEGIN');

        // Obtener items del carrito
        const carritoItems = await pool.query(
            `SELECT c.producto_id, c.cantidad, p.precio, p.precio_promocion 
             FROM carrito c 
             JOIN productos p ON c.producto_id = p.id 
             WHERE c.usuario_id = $1`,
            [usuarioId]
        );

        if (carritoItems.rows.length === 0) {
            return res.status(400).json({ error: 'Carrito vacío' });
        }

        // Calcular total
        let total = 0;
        for (const item of carritoItems.rows) {
            const precio = item.precio_promocion || item.precio;
            total += precio * item.cantidad;
        }

        // Crear pedido
        const pedidoResult = await pool.query(
            `INSERT INTO pedidos (usuario_id, total, direccion_envio, metodo_pago) 
             VALUES ($1, $2, $3, $4) RETURNING id`,
            [usuarioId, total, direccionEnvio, metodoPago]
        );

        const pedidoId = pedidoResult.rows[0].id;

        // Crear detalles del pedido y actualizar stock
        for (const item of carritoItems.rows) {
            const precio = item.precio_promocion || item.precio;
            
            await pool.query(
                `INSERT INTO detalles_pedido (pedido_id, producto_id, cantidad, precio) 
                 VALUES ($1, $2, $3, $4)`,
                [pedidoId, item.producto_id, item.cantidad, precio]
            );

            await pool.query(
                'UPDATE productos SET stock = stock - $1 WHERE id = $2',
                [item.cantidad, item.producto_id]
            );
        }

        // Limpiar carrito
        await pool.query('DELETE FROM carrito WHERE usuario_id = $1', [usuarioId]);

        await pool.query('COMMIT');

        // Generar PDF de factura
        const facturaUrl = await generarFacturaPDF(pedidoId);

        res.json({ 
            mensaje: 'Pedido creado exitosamente', 
            pedidoId, 
            facturaUrl 
        });

    } catch (error) {
        await pool.query('ROLLBACK');
        console.error(error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Función para generar PDF de factura
async function generarFacturaPDF(pedidoId) {
    return new Promise(async (resolve, reject) => {
        try {
            const doc = new PDFDocument();
            const filename = `factura_${pedidoId}_${Date.now()}.pdf`;
            const filepath = path.join(__dirname, 'public', 'facturas', filename);
            
            // Crear directorio si no existe
            const facturasDir = path.join(__dirname, 'public', 'facturas');
            if (!fs.existsSync(facturasDir)) {
                fs.mkdirSync(facturasDir, { recursive: true });
            }

            doc.pipe(fs.createWriteStream(filepath));

            // Obtener datos del pedido
            const pedidoData = await pool.query(
                `SELECT p.*, u.nombre, u.apellido, u.documento, u.email 
                 FROM pedidos p 
                 JOIN usuarios u ON p.usuario_id = u.id 
                 WHERE p.id = $1`,
                [pedidoId]
            );

            const detallesData = await pool.query(
                `SELECT dp.*, pr.nombre as producto_nombre 
                 FROM detalles_pedido dp 
                 JOIN productos pr ON dp.producto_id = pr.id 
                 WHERE dp.pedido_id = $1`,
                [pedidoId]
            );

            const pedido = pedidoData.rows[0];
            const detalles = detallesData.rows;

            // Encabezado de la factura
            doc.fontSize(20).text('SPORTSHOP - FACTURA', 50, 50);
            doc.fontSize(12).text(`Factura #: ${pedido.id}`, 50, 80);
            doc.text(`Fecha: ${new Date(pedido.fecha_pedido).toLocaleDateString()}`, 50, 95);

            // Información del cliente
            doc.text(`Cliente: ${pedido.nombre} ${pedido.apellido}`, 50, 120);
            doc.text(`Documento: ${pedido.documento}`, 50, 135);
            doc.text(`Email: ${pedido.email}`, 50, 150);

            // Detalles de los productos
            let yPosition = 180;
            doc.text('Producto', 50, yPosition);
            doc.text('Cantidad', 250, yPosition);
            doc.text('Precio', 350, yPosition);
            doc.text('Total', 450, yPosition);
            
            yPosition += 20;
            detalles.forEach(detalle => {
                const totalProducto = detalle.cantidad * detalle.precio;
                doc.text(detalle.producto_nombre, 50, yPosition);
                doc.text(detalle.cantidad.toString(), 250, yPosition);
                doc.text(`$${detalle.precio.toLocaleString()}`, 350, yPosition);
                doc.text(`$${totalProducto.toLocaleString()}`, 450, yPosition);
                yPosition += 20;
            });

            // Total
            yPosition += 10;
            doc.text(`TOTAL: $${pedido.total.toLocaleString()}`, 350, yPosition, { bold: true });

            doc.end();

            doc.on('end', () => {
                resolve(`/facturas/${filename}`);
            });

        } catch (error) {
            reject(error);
        }
    });
}

app.listen(PORT, () => {
    console.log(`Servidor corriendo en puerto ${PORT}`);
});