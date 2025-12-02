import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mysql from 'mysql2';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Hello, World!');
});

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
});

// -----------------------------------------------------USER ROUTES---------------------------------------------------- 
app.post("/user", (req, res) => {
  const { name, email, password } = req.body;
  const createdAt = new Date();
  const updatedAt = new Date();

  const query = "INSERT INTO users (name, email, password, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)";
  const values = [name, email, password, createdAt, updatedAt];
  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Error inserting user:", err);
      return res.status(500).json({ error: "Database error" });
    }

  res.json({
    message: "User created successfully",
   user: {
    name,
    email,
    userId: result.insertId,
    createdAt,
    updatedAt 
  }
    
  });
})
});

app.get('/users', (req, res) => {
  const query = "SELECT * FROM users";
  db.query(query, (err, results) => {
    if (err) {
      console.error("Error fetching users:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(results);
  });
});

app.delete('/user/:id', (req, res) => {
  const userId = req.params.id;
  const query = "DELETE FROM users WHERE id = ?";
  db.query(query, [userId], (err, result) => {
    if (err) {
      console.error("Error deleting user:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ message: "User deleted successfully", userId });
    
  });
});
app.put('/user/:id', (req, res) => {
  const userId = req.params.id;
  const { name, email, password } = req.body;
  const updatedAt = new Date();
  const query = "UPDATE users SET name = ?, email = ?, password = ?, updatedAt = ? WHERE id = ?";
  const values = [name, email, password, updatedAt, userId];
  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Error updating user:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ message: "User updated successfully", user: { userId, name, email, updatedAt } });
  });
});


//-----------------------------------------------------Product Route----------------------------------------------------
app.post("/product", (req, res) => {
  const { name, description, price, quantity } = req.body;
  const createdAt = new Date();
  const updatedAt = new Date();
  const query = "INSERT INTO products (name, description, price, quantity, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?)";
  const values = [name, description, price, quantity, createdAt, updatedAt];
  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Error inserting product:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({
      message: "Product created successfully",
      product: {
        productId: result.insertId,
        name,
        description,
        price,
        quantity,
        createdAt,
        updatedAt
      }
    });
  });
});

app.get('/products', (req, res) => {
  const query = "SELECT * FROM products";
  db.query(query, (err, results) => {
    if (err) {
      console.error("Error fetching products:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json(results);
  });
});

app.delete('/product/:id', (req, res) => {
  const productId = req.params.id;
  const query = "DELETE FROM products WHERE id = ?";
  db.query(query, [productId], (err, result) => {
    if (err) {
      console.error("Error deleting product:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ message: "Product deleted successfully", productId });
  });
});

app.put('/product/:id', (req, res) => {
  const productId = req.params.id;
  const { name, description, price, quantity } = req.body;
  const updatedAt = new Date();
  const query = "UPDATE products SET name = ?, description = ?, price = ?, quantity = ?, updatedAt = ? WHERE id = ?";
  const values = [name, description, price, quantity, updatedAt, productId];
  db.query(query, values, (err, result) => {
    if (err) {
      console.error("Error updating product:", err);
      return res.status(500).json({ error: "Database error" });
    }
    res.json({ message: "Product updated successfully", product: { productId, name, description, price, quantity, updatedAt } });
  });
});

//-----------------------------------------------------------------ORDER Route--------------------------------------------------------------
//userid
//productid
//zero or more products
//totalprice

app.post("/order", (req, res) => {
  const { userId, products, totalPrice } = req.body;
  const createdAt = new Date();
  const updatedAt = new Date();

  if (!products || products.length === 0) {
    return res.status(400).json({ error: "At least one product is required to create an order" });
  }

  const productIds = products.map(p => p.productId);
  const quantityCheckQuery = `SELECT id, quantity FROM products WHERE id IN (${productIds.map(() => "?").join(",")})`;

  db.query(quantityCheckQuery, productIds, (qtyErr, stockResults) => {
    if (qtyErr) {
      console.error("Error checking product quantities:", qtyErr);
      return res.status(500).json({ error: "Database error" });
    }

    for (const item of products) {
      const stockItem = stockResults.find(s => s.id === item.productId);
      if (!stockItem || stockItem.quantity < item.quantity) {
        return res.status(400).json({ error: `Insufficient stock for product ID ${item.productId}` });
      }
    }

    const orderQuery = "INSERT INTO orders (userId, totalPrice, createdAt, updatedAt) VALUES (?, ?, ?, ?)";
    db.query(orderQuery, [userId, totalPrice, createdAt, updatedAt], (err, orderResult) => {
      if (err) {
        console.error("Error inserting order:", err);
        return res.status(500).json({ error: "Database error" });
      }

      const orderId = orderResult.insertId;
      const values = products.map(p => [orderId, p.productId, p.quantity]);
      const orderItemsQuery = "INSERT INTO order_items (orderId, productId, quantity) VALUES ?";

      db.query(orderItemsQuery, [values], (itemErr) => {
        if (itemErr) {
          console.error("Error inserting order items:", itemErr);
          return res.status(500).json({ error: "Database error" });
        }

        const updateStockQueries = products.map(item => {
          return new Promise((resolve, reject) => {
            const updateQuery = "UPDATE products SET quantity = quantity - ? WHERE id = ?";
            db.query(updateQuery, [item.quantity, item.productId], (updateErr) => {
              if (updateErr) return reject(updateErr);
              resolve();
            });
          });
        });

        Promise.all(updateStockQueries)
          .then(() => {
            res.json({
              message: "Order created successfully",
              orderId,
              userId,
              totalPrice,
              createdAt,
              updatedAt
            });
          })
          .catch(stockErr => {
            console.error("Error updating stock:", stockErr);
            res.status(500).json({ error: "Order created but stock update failed" });
          });
      });
    });
  });
});



app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

export default app;