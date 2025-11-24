// server.js - Version PostgreSQL pour Render.com
const express = require('express');
const { Client } = require('pg');
const path = require('path');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(__dirname));

// Connexion à PostgreSQL (Render fournit l'URL automatiquement)
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

// Connexion à la base de données
client.connect()
  .then(() => {
    console.log('✅ Base de données PostgreSQL connectée!');
    createTables();
  })
  .catch(err => {
    console.error('❌ Erreur de connexion DB:', err);
  });

// Créer les tables
async function createTables() {
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Table users créée');
  } catch (err) {
    console.error('❌ Erreur création table:', err);
  }
}

// Route pour la page d'accueil
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// Route pour l'inscription
app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  
  console.log('📝 Tentative d\'inscription:', { name, email });
  
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Tous les champs sont requis' });
  }
  
  try {
    // Vérifier si l'email existe déjà
    const checkResult = await client.query('SELECT * FROM users WHERE email = $1', [email]);
    
    if (checkResult.rows.length > 0) {
      return res.status(400).json({ error: 'Email déjà utilisé' });
    }
    
    // Hasher le mot de passe
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Insérer le nouvel utilisateur
    const result = await client.query(
      'INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email',
      [name, email, hashedPassword]
    );
    
    const user = result.rows[0];
    console.log('✅ Utilisateur créé:', user);
    
    res.json({ 
      success: true, 
      message: 'Compte créé avec succès!',
      user: { id: user.id, name: user.name, email: user.email }
    });
    
  } catch (error) {
    console.error('❌ Erreur inscription:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Route pour la connexion
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  console.log('🔐 Tentative de connexion:', { email });
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis' });
  }
  
  try {
    // Trouver l'utilisateur
    const result = await client.query('SELECT * FROM users WHERE email = $1', [email]);
    
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Email ou mot de passe incorrect' });
    }
    
    const user = result.rows[0];
    
    // Vérifier le mot de passe
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ error: 'Email ou mot de passe incorrect' });
    }
    
    console.log('✅ Connexion réussie:', user.name);
    
    res.json({ 
      success: true, 
      message: 'Connexion réussie!',
      user: { id: user.id, name: user.name, email: user.email }
    });
    
  } catch (error) {
    console.error('❌ Erreur connexion:', error);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Démarrer le serveur
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur le port ${PORT}`);
});