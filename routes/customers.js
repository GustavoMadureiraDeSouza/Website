const express = require("express");
const router = express.Router();

const pool = require("../config/database");

// ======================================
// LIST ALL CUSTOMERS
// ======================================

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
            SELECT
                c.id,
                c.nome,
                c.email,
                c.telefone,
                c.cidade,
                c.estado,
                c.data_cadastro,
                e.id AS address_id,
                e.tipo AS address_type,
                e.logradouro,
                e.numero,
                e.bairro,
                e.cidade AS address_city,
                e.estado AS address_state,
                e.cep
            FROM cliente c
            LEFT JOIN endereco e
                ON c.id = e.id_cliente
            ORDER BY c.id;
        `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching customers:", error);

    res.status(500).json({
      success: false,
      message: "Error fetching customers.",
    });
  }
});

// ======================================
// CREATE CUSTOMER
// ======================================

router.post("/", async (req, res) => {
  const { nome, email, telefone, cidade, estado, endereco } = req.body;

  if (!nome || !email || !telefone || !cidade || !estado) {
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos obrigatórios.",
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const customerResult = await client.query(
      `INSERT INTO cliente
                (nome, email, telefone, cidade, estado, data_cadastro)
             VALUES ($1, $2, $3, $4, $5, CURRENT_DATE)
             RETURNING id`,
      [nome, email, telefone, cidade, estado],
    );

    const customerId = customerResult.rows[0].id;

    if (endereco) {
      await client.query(
        `INSERT INTO endereco
                    (id_cliente, tipo, logradouro, numero, bairro, cidade, estado, cep)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          customerId,
          endereco.tipo,
          endereco.logradouro,
          endereco.numero,
          endereco.bairro,
          endereco.cidade,
          endereco.estado,
          endereco.cep,
        ],
      );
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Customer registered successfully!",
      customerId,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Error creating customer:", error);

    res.status(500).json({
      success: false,
      message: "Error creating customer.",
    });
  } finally {
    if (client) client.release();
  }
});

// ======================================
// UPDATE CUSTOMER
// ======================================

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const { nome, email, telefone, cidade, estado, endereco } = req.body;

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid customer ID.",
    });
  }

  if (!nome || !email || !telefone || !cidade || !estado) {
    return res.status(400).json({
      success: false,
      message: "All required fields must be filled.",
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE cliente
             SET nome = $1,
                 email = $2,
                 telefone = $3,
                 cidade = $4,
                 estado = $5
             WHERE id = $6
             RETURNING *`,
      [nome, email, telefone, cidade, estado, id],
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    if (endereco) {
      const addressResult = await client.query(
        `SELECT id
                 FROM endereco
                 WHERE id_cliente = $1
                 ORDER BY id
                 LIMIT 1`,
        [id],
      );

      const addressValues = [
        endereco.tipo,
        endereco.logradouro,
        endereco.numero,
        endereco.bairro,
        endereco.cidade,
        endereco.estado,
        endereco.cep,
      ];

      if (addressResult.rowCount > 0) {
        await client.query(
          `UPDATE endereco
                     SET tipo = $1,
                         logradouro = $2,
                         numero = $3,
                         bairro = $4,
                         cidade = $5,
                         estado = $6,
                         cep = $7
                     WHERE id = $8`,
          [...addressValues, addressResult.rows[0].id],
        );
      } else {
        await client.query(
          `INSERT INTO endereco
                        (id_cliente, tipo, logradouro, numero, bairro, cidade, estado, cep)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, ...addressValues],
        );
      }
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Customer updated successfully!",
      data: result.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Error updating customer:", error);

    res.status(500).json({
      success: false,
      message: "Error updating customer.",
    });
  } finally {
    if (client) client.release();
  }
});

// ======================================
// DELETE CUSTOMER
// ======================================

router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid customer ID.",
    });
  }

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const customerResult = await client.query(
      "SELECT id FROM cliente WHERE id = $1 FOR UPDATE",
      [id],
    );

    if (customerResult.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    // Remove addresses belonging to the customer
    await client.query("DELETE FROM endereco WHERE id_cliente = $1", [id]);

    // Delete customer
    await client.query("DELETE FROM cliente WHERE id = $1", [id]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Customer deleted successfully!",
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Error deleting customer:", error);

    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message: "Customer cannot be deleted because related records exist.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Error deleting customer.",
    });
  } finally {
    if (client) client.release();
  }
});

module.exports = router;
