const express = require("express");
const router = express.Router();

const pool = require("../config/database");

// ==============================
// LIST PRODUCTS
// ==============================

router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.id,
        p.nome,
        p.id_categoria,
        p.id_fornecedor,
        p.preco,
        p.unidade,
        p.ativo,

        c.nome AS categoria,
        f.nome AS fornecedor,

        e.quantidade AS estoque_atual,
        e.estoque_minimo,
        e.localizacao,

        cp.custo AS custo_atual,
        cp.data_atualizacao AS data_custo

      FROM produto p

      LEFT JOIN categoria c
        ON c.id = p.id_categoria

      LEFT JOIN fornecedor f
        ON f.id = p.id_fornecedor

      LEFT JOIN LATERAL (
        SELECT
          quantidade,
          estoque_minimo,
          localizacao
        FROM estoque
        WHERE id_produto = p.id
        ORDER BY id DESC
        LIMIT 1
      ) e ON TRUE

      LEFT JOIN LATERAL (
        SELECT
          custo,
          data_atualizacao
        FROM custo_produto
        WHERE id_produto = p.id
        ORDER BY data_atualizacao DESC, id DESC
        LIMIT 1
      ) cp ON TRUE

      ORDER BY p.id;
    `);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error loading products:", error);

    res.status(500).json({
      success: false,
      message: "Não foi possível carregar os produtos.",
    });
  }
});

// ==============================
// LIST CATEGORIES AND SUPPLIERS
// ==============================

router.get("/options", async (req, res) => {
  try {
    const [categories, suppliers] = await Promise.all([
      pool.query(`
        SELECT id, nome
        FROM categoria
        ORDER BY nome;
      `),

      pool.query(`
        SELECT id, nome
        FROM fornecedor
        ORDER BY nome;
      `),
    ]);

    res.json({
      success: true,
      data: {
        categorias: categories.rows,
        fornecedores: suppliers.rows,
      },
    });
  } catch (error) {
    console.error("Error loading product options:", error);

    res.status(500).json({
      success: false,
      message: "Não foi possível carregar categorias e fornecedores.",
    });
  }
});

// ==============================
// CREATE PRODUCT
// ==============================

router.post("/", async (req, res) => {
  const {
    nome,
    id_categoria,
    id_fornecedor,
    preco,
    unidade,
    ativo = true,
  } = req.body;

  if (
    !nome ||
    !Number.isInteger(Number(id_categoria)) ||
    !Number.isInteger(Number(id_fornecedor)) ||
    preco === undefined ||
    preco === null ||
    preco === "" ||
    !unidade
  ) {
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos obrigatórios.",
    });
  }

  const price = Number(preco);

  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({
      success: false,
      message: "Informe um preço válido.",
    });
  }

  if (typeof ativo !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "O campo ativo deve ser verdadeiro ou falso.",
    });
  }

  try {
    const result = await pool.query(
      `
        INSERT INTO produto (
          nome,
          id_categoria,
          id_fornecedor,
          preco,
          unidade,
          ativo
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *;
      `,
      [
        nome.trim(),
        Number(id_categoria),
        Number(id_fornecedor),
        price,
        unidade.trim(),
        ativo,
      ],
    );

    res.status(201).json({
      success: true,
      message: "Produto cadastrado com sucesso!",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error creating product:", error);

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Categoria ou fornecedor não encontrado.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Não foi possível cadastrar o produto.",
    });
  }
});

// ==============================
// UPDATE PRODUCT
// ==============================

router.put("/:id", async (req, res) => {
  const productId = Number(req.params.id);

  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID do produto inválido.",
    });
  }

  const { nome, id_categoria, id_fornecedor, preco, unidade, ativo } = req.body;

  if (
    !nome ||
    !Number.isInteger(Number(id_categoria)) ||
    !Number.isInteger(Number(id_fornecedor)) ||
    preco === undefined ||
    preco === null ||
    preco === "" ||
    !unidade ||
    typeof ativo !== "boolean"
  ) {
    return res.status(400).json({
      success: false,
      message: "Preencha todos os campos obrigatórios.",
    });
  }

  const price = Number(preco);

  if (!Number.isFinite(price) || price < 0) {
    return res.status(400).json({
      success: false,
      message: "Informe um preço válido.",
    });
  }

  try {
    const result = await pool.query(
      `
        UPDATE produto
        SET
          nome = $1,
          id_categoria = $2,
          id_fornecedor = $3,
          preco = $4,
          unidade = $5,
          ativo = $6
        WHERE id = $7
        RETURNING *;
      `,
      [
        nome.trim(),
        Number(id_categoria),
        Number(id_fornecedor),
        price,
        unidade.trim(),
        ativo,
        productId,
      ],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Produto não encontrado.",
      });
    }

    res.json({
      success: true,
      message: "Produto atualizado com sucesso!",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating product:", error);

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Categoria ou fornecedor não encontrado.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Não foi possível atualizar o produto.",
    });
  }
});

// ==============================
// DELETE PRODUCT
// ==============================

router.delete("/:id", async (req, res) => {
  const productId = Number(req.params.id);

  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({
      success: false,
      message: "ID do produto inválido.",
    });
  }

  try {
    const result = await pool.query(
      `
        DELETE FROM produto
        WHERE id = $1
        RETURNING id;
      `,
      [productId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Produto não encontrado.",
      });
    }

    res.json({
      success: true,
      message: "Produto excluído com sucesso!",
    });
  } catch (error) {
    console.error("Error deleting product:", error);

    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message:
          "Este produto possui registros vinculados e não pode ser excluído.",
      });
    }

    res.status(500).json({
      success: false,
      message: "Não foi possível excluir o produto.",
    });
  }
});

module.exports = router;
