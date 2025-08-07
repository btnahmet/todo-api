const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJSDoc = require('swagger-jsdoc');

const app = express();

app.use(cors());
app.use(express.json());

const SECRET_KEY = 'supersecretkey';
let users = [];
let todos = [];
let userIdCounter = 1;
let todoIdCounter = 1;

// Swagger setup
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'ToDo API',
      version: '1.0.0',
      description: 'Flutter tabanlı ToDo uygulaması için REST API dokümantasyonu',
    },
    servers: [{ url: 'http://localhost:3000/api' }],
  },
  apis: ['./app.js'],
};
const swaggerSpec = swaggerJSDoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Middleware
function authenticateToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Token gerekli' });
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ message: 'Geçersiz token' });
    req.user = user;
    next();
  });
}

/**
 * @swagger
 * /api/register:
 *   post:
 *     summary: Yeni kullanıcı kaydı
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, surname, username, password]
 *             properties:
 *               name:
 *                 type: string
 *               surname:
 *                 type: string
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       201:
 *         description: Kayıt başarılı
 *       409:
 *         description: Kullanıcı zaten var
 */
app.post('/api/register', async (req, res) => {
  const { name, surname, username, password } = req.body;
  if (!name || !surname || !username || !password)
    return res.status(400).json({ message: 'Eksik bilgi' });

  if (users.find(u => u.username === username))
    return res.status(409).json({ message: 'Kullanıcı adı zaten var' });

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = {
    id: userIdCounter++,
    name,
    surname,
    username,
    password: hashedPassword,
    createdAt: new Date().toISOString(),
  };
  users.push(newUser);
  res.status(201).json({ message: 'Kayıt başarılı' });
});



/**
 * @swagger
 * /api/login:
 *   post:
 *     summary: Kullanıcı girişi
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [username, password]
 *             properties:
 *               username:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Token döner
 *       401:
 *         description: Hatalı giriş
 */
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ message: 'Geçersiz bilgiler' });

  const token = jwt.sign({ id: user.id, username: user.username }, SECRET_KEY);
  res.json({ token });
});

/**
 * @swagger
 * /api/profile:
 *   get:
 *     summary: Giriş yapan kullanıcının profil bilgileri
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Kullanıcı bilgileri
 */
app.get('/api/profile', authenticateToken, (req, res) => {
  const user = users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: 'Kullanıcı bulunamadı' });
  res.json({
    id: user.id,
    name: user.name,
    surname: user.surname,
    username: user.username,
    createdAt: user.createdAt,
  });
});

/**
 * @swagger
 * /api/todos:
 *   get:
 *     summary: Kullanıcının tüm görevlerini getir
 *     tags: [Todos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Todo listesi
 */
app.get('/api/todos', authenticateToken, (req, res) => {
  const userTodos = todos.filter(t => t.userId === req.user.id);
  res.json(userTodos);
});

/**
 * @swagger
 * /api/todos:
 *   post:
 *     summary: Yeni görev ekle
 *     tags: [Todos]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               dueDate:
 *                 type: string
 *                 format: date-time
 *     responses:
 *       201:
 *         description: Görev eklendi
 */
app.post('/api/todos', authenticateToken, (req, res) => {
  const { title, description, dueDate } = req.body;
  if (!title) return res.status(400).json({ message: 'Başlık zorunlu' });

  const newTodo = {
    id: todoIdCounter++,
    title,
    description: description || '',
    isDone: false,
    createdAt: new Date().toISOString(),
    dueDate: dueDate || null,
    userId: req.user.id,
  };
  todos.push(newTodo);
  res.status(201).json(newTodo);
});

/**
 * @swagger
 * /api/todos/{id}:
 *   put:
 *     summary: Bir görevi güncelle
 *     tags: [Todos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               isDone: { type: boolean }
 *               dueDate: { type: string, format: date-time }
 *     responses:
 *       200:
 *         description: Güncellenmiş görev
 */
app.put('/api/todos/:id', authenticateToken, (req, res) => {
  const todo = todos.find(t => t.id == req.params.id && t.userId === req.user.id);
  if (!todo) return res.status(404).json({ message: 'Görev bulunamadı' });

  const { title, description, isDone, dueDate } = req.body;
  todo.title = title ?? todo.title;
  todo.description = description ?? todo.description;
  todo.isDone = isDone ?? todo.isDone;
  todo.dueDate = dueDate ?? todo.dueDate;

  res.json(todo);
});

/**
 * @swagger
 * /api/todos/{id}:
 *   delete:
 *     summary: Görev sil
 *     tags: [Todos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - name: id
 *         in: path
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Silindi
 */
app.delete('/api/todos/:id', authenticateToken, (req, res) => {
  const index = todos.findIndex(t => t.id == req.params.id && t.userId === req.user.id);
  if (index === -1) return res.status(404).json({ message: 'Görev bulunamadı' });
  todos.splice(index, 1);
  res.json({ message: 'Silindi' });
});

/**
 * @swagger
 * /api/stats:
 *   get:
 *     summary: Kullanıcının görev istatistiklerini getir
 *     tags: [Todos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Toplam, tamamlanan ve bekleyen görev sayısı
 */
app.get('/api/stats', authenticateToken, (req, res) => {
  const userTodos = todos.filter(t => t.userId === req.user.id);
  const total = userTodos.length;
  const done = userTodos.filter(t => t.isDone).length;
  const pending = total - done;
  res.json({ total, done, pending });
});

// Swagger auth scheme (en alta eklenir)
swaggerOptions.definition.components = {
  securitySchemes: {
    bearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    },
  },
};

const PORT = 3000;
app.listen(PORT, () => console.log(`API çalışıyor → http://localhost:${PORT}`));
