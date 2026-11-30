const express = require("express");
const path = require("path");
const productsRoutes = require("./routes/products");
const customersRoutes = require("./routes/customers");
require("dotenv").config();

const pool = require("./config/database");

const app = express();

app.use(express.json());
app.use("/api/products", productsRoutes);
app.use("/api/customers", customersRoutes);
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS server_time");

    res.json({
      success: true,
      message: "Database connection successful!",
      databaseTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
