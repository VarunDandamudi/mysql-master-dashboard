const express = require('express');
const mysql = require('mysql2/promise');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

let connection = null;
let dbConfig = null;

// Helper to keep connection alive or reconnect
const getConn = async () => {
    if (!connection) {
        throw new Error('Not connected to database.');
    }
    return connection;
};

// 1. Connection Endpoint
app.post('/api/connect', async (req, res) => {
    try {
        const { host, user, password, database } = req.body;
        dbConfig = { host, user, password, multipleStatements: true }; // Enable multiple statements for schema

        // Initial connection without database to create it if needed
        const tempConn = await mysql.createConnection({ host, user, password });
        await tempConn.query(`CREATE DATABASE IF NOT EXISTS ${database || 'sql_master_demo'}`);
        await tempConn.end();

        // Connect to the specific DB
        dbConfig.database = database || 'sql_master_demo';
        connection = await mysql.createConnection(dbConfig);

        res.json({ success: true, message: 'Connected successfully!' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// 2. Initialize / Seed Database
app.post('/api/init', async (req, res) => {
    try {
        const conn = await getConn();
        const schemaPath = path.join(__dirname, 'schema.sql');
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');

        // Manual split by custom separator to handle Stored Procedures cleanly
        // parsing standard SQL splits is hard, so we use a custom marker in the file
        const statements = schemaSql
            .split('/*---SPLIT---*/')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        for (const statement of statements) {
            await conn.query(statement);
        }

        res.json({ success: true, message: 'Database initialized with Tables, Views, Procedures, and Triggers.' });
    } catch (err) {
        console.error("Schema Init Error:", err);
        res.status(500).json({ error: err.message });
    }
});

// 3. Raw Query Execution
app.post('/api/query', async (req, res) => {
    try {
        const conn = await getConn();
        const { sql } = req.body;

        // Prevent strictly dangerous commands if you want, but this is a test app, so we allow it.
        const [rows, fields] = await conn.query(sql);
        res.json({ results: rows, meta: fields });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// 4. Special Demos
app.get('/api/tables', async (req, res) => {
    try {
        const conn = await getConn();
        const [rows] = await conn.query("SHOW TABLES");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/procedure-demo', async (req, res) => {
    try {
        const conn = await getConn();
        // Call the 'PlaceOrder' procedure
        // PlaceOrder(cust_id, prod_id, qty)
        const { customerId, productId, qty } = req.body;
        await conn.query(`CALL PlaceOrder(?, ?, ?)`, [customerId, productId, qty]);
        res.json({ success: true, message: 'Procedure executed successfully. Order placed.' });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
