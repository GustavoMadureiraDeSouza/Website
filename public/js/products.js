const API_URL = "/api/products";

let products = [];
let categories = [];
let suppliers = [];

const tableBody = document.getElementById("productsTableBody");
const totalProducts = document.getElementById("totalProducts");
const activeProducts = document.getElementById("activeProducts");
const lowStockProducts = document.getElementById("lowStockProducts");

const productModal = document.getElementById("productModal");
const productForm = document.getElementById("productForm");
const notification = document.getElementById("notification");

// ==============================
// NOTIFICATIONS
// ==============================

function showNotification(message, type = "success") {
  notification.textContent = message;
  notification.className = `notification show ${type}`;

  setTimeout(() => {
    notification.className = "notification";
  }, 3500);
}

// ==============================
// LOAD PRODUCT OPTIONS
// ==============================

async function loadProductOptions() {
  try {
    const response = await fetch(`${API_URL}/options`);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Erro ao carregar opções.");
    }

    categories = result.data.categorias;
    suppliers = result.data.fornecedores;

    renderSelectOptions();
  } catch (error) {
    console.error(error);
    showNotification(
      "Não foi possível carregar categorias e fornecedores.",
      "error",
    );
  }
}

// ==============================
// RENDER SELECT OPTIONS
// ==============================

function renderSelectOptions() {
  const categorySelect = document.getElementById("productCategory");
  const filterCategory = document.getElementById("filterCategory");
  const supplierSelect = document.getElementById("productSupplier");

  categorySelect.innerHTML = `
    <option value="">Selecione uma categoria</option>
    ${categories
      .map(
        (category) => `
          <option value="${escapeHTML(category.id)}">
            ${escapeHTML(category.nome)}
          </option>
        `,
      )
      .join("")}
  `;

  filterCategory.innerHTML = `
    <option value="">Todas as categorias</option>
    ${categories
      .map(
        (category) => `
          <option value="${escapeHTML(category.id)}">
            ${escapeHTML(category.nome)}
          </option>
        `,
      )
      .join("")}
  `;

  supplierSelect.innerHTML = `
    <option value="">Selecione um fornecedor</option>
    ${suppliers
      .map(
        (supplier) => `
          <option value="${escapeHTML(supplier.id)}">
            ${escapeHTML(supplier.nome)}
          </option>
        `,
      )
      .join("")}
  `;
}

// ==============================
// LOAD PRODUCTS
// ==============================

async function loadProducts() {
  try {
    const response = await fetch(API_URL);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Erro ao carregar produtos.");
    }

    products = result.data;

    renderProducts(products);
  } catch (error) {
    console.error(error);

    totalProducts.textContent = "—";
    activeProducts.textContent = "—";
    lowStockProducts.textContent = "—";

    tableBody.innerHTML = `
      <tr>
        <td colspan="9">Erro ao carregar produtos.</td>
      </tr>
    `;

    showNotification("Não foi possível carregar os produtos.", "error");
  }
}

// ==============================
// FORMAT VALUES
// ==============================

function formatCurrency(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "—";
  }

  return number.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatQuantity(value) {
  if (value === null || value === undefined) {
    return "—";
  }

  return Number(value).toLocaleString("pt-BR");
}

// ==============================
// RENDER PRODUCTS
// ==============================

function renderProducts(data) {
  totalProducts.textContent = products.length;

  activeProducts.textContent = products.filter(
    (product) => product.ativo === true,
  ).length;

  lowStockProducts.textContent = products.filter((product) => {
    if (
      product.estoque_atual === null ||
      product.estoque_atual === undefined ||
      product.estoque_minimo === null ||
      product.estoque_minimo === undefined
    ) {
      return false;
    }

    return Number(product.estoque_atual) <= Number(product.estoque_minimo);
  }).length;

  if (data.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9">Nenhum produto encontrado.</td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = data
    .map((product) => {
      const isActive = product.ativo === true;

      const hasLowStock =
        product.estoque_atual !== null &&
        product.estoque_atual !== undefined &&
        product.estoque_minimo !== null &&
        product.estoque_minimo !== undefined &&
        Number(product.estoque_atual) <= Number(product.estoque_minimo);

      return `
        <tr>
          <td>${escapeHTML(product.id)}</td>

          <td>${escapeHTML(product.nome)}</td>

          <td>${escapeHTML(product.categoria || "—")}</td>

          <td>${escapeHTML(product.fornecedor || "—")}</td>

          <td>${formatCurrency(product.preco)}</td>

          <td>
            <span class="${hasLowStock ? "stock-low" : ""}">
              ${formatQuantity(product.estoque_atual)}
            </span>
          </td>

          <td>${formatCurrency(product.custo_atual)}</td>

          <td>
            <span class="status-badge ${isActive ? "status-active" : "status-inactive"}">
              ${isActive ? "Ativo" : "Inativo"}
            </span>
          </td>

          <td>
            <div class="action-buttons">
              <button
                class="btn-edit"
                data-action="edit"
                data-id="${escapeHTML(product.id)}">
                Editar
              </button>

              <button
                class="btn-delete"
                data-action="delete"
                data-id="${escapeHTML(product.id)}">
                Excluir
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

// ==============================
// ESCAPE HTML
// ==============================

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character],
  );
}

// ==============================
// OPEN MODAL
// ==============================

function openProductModal(product = null) {
  productForm.reset();

  document.getElementById("productId").value = "";

  const isEditing = product !== null;

  document.getElementById("productModalTitle").textContent = isEditing
    ? "Editar produto"
    : "Novo produto";

  document.querySelector('#productForm button[type="submit"]').textContent =
    isEditing ? "Atualizar produto" : "Salvar produto";

  if (isEditing) {
    document.getElementById("productId").value = product.id;
    document.getElementById("productName").value = product.nome || "";
    document.getElementById("productCategory").value =
      product.id_categoria || "";
    document.getElementById("productSupplier").value =
      product.id_fornecedor || "";
    document.getElementById("productPrice").value = product.preco ?? "";
    document.getElementById("productUnit").value = product.unidade || "";
    document.getElementById("productStatus").value = String(product.ativo);
  }

  productModal.classList.add("show");
}

// ==============================
// CLOSE MODAL
// ==============================

function closeProductModal() {
  productModal.classList.remove("show");
  productForm.reset();
  document.getElementById("productId").value = "";
}

// ==============================
// SAVE PRODUCT
// ==============================

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const productId = document.getElementById("productId").value;
  const isEditing = Boolean(productId);

  const productData = {
    nome: document.getElementById("productName").value.trim(),

    id_categoria: Number(document.getElementById("productCategory").value),

    id_fornecedor: Number(document.getElementById("productSupplier").value),

    preco: document.getElementById("productPrice").value,

    unidade: document.getElementById("productUnit").value.trim(),

    ativo: document.getElementById("productStatus").value === "true",
  };

  const url = isEditing ? `${API_URL}/${productId}` : API_URL;
  const method = isEditing ? "PUT" : "POST";

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(productData),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Não foi possível salvar o produto.");
    }

    closeProductModal();

    showNotification(
      isEditing
        ? "Produto atualizado com sucesso!"
        : "Produto cadastrado com sucesso!",
    );

    await loadProducts();
  } catch (error) {
    console.error(error);
    showNotification(error.message, "error");
  }
});

// ==============================
// EDIT AND DELETE ACTIONS
// ==============================

tableBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");

  if (!button) return;

  const productId = Number(button.dataset.id);
  const action = button.dataset.action;

  const product = products.find((item) => Number(item.id) === productId);

  if (!product) return;

  // EDIT PRODUCT

  if (action === "edit") {
    openProductModal(product);
    return;
  }

  // DELETE PRODUCT

  if (action === "delete") {
    const confirmed = confirm(
      `Deseja realmente excluir o produto ${product.nome}?`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/${productId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Erro ao excluir produto.");
      }

      showNotification("Produto excluído com sucesso!");

      await loadProducts();
    } catch (error) {
      console.error(error);
      showNotification(error.message, "error");
    }
  }
});

// ==============================
// SEARCH PRODUCTS
// ==============================

document
  .getElementById("searchProduct")
  .addEventListener("input", applyFilters);

document
  .getElementById("filterCategory")
  .addEventListener("change", applyFilters);

function applyFilters() {
  const search = document
    .getElementById("searchProduct")
    .value.toLowerCase()
    .trim();

  const categoryId = document.getElementById("filterCategory").value;

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      String(product.nome).toLowerCase().includes(search) ||
      String(product.categoria || "")
        .toLowerCase()
        .includes(search) ||
      String(product.fornecedor || "")
        .toLowerCase()
        .includes(search);

    const matchesCategory =
      !categoryId || String(product.id_categoria) === categoryId;

    return matchesSearch && matchesCategory;
  });

  renderProducts(filteredProducts);
}

// ==============================
// BUTTON EVENTS
// ==============================

document
  .getElementById("addProductButton")
  .addEventListener("click", () => openProductModal());

document
  .getElementById("closeProductModalButton")
  .addEventListener("click", closeProductModal);

document
  .getElementById("cancelProductButton")
  .addEventListener("click", closeProductModal);

productModal.addEventListener("click", (event) => {
  if (event.target === productModal) {
    closeProductModal();
  }
});

// ==============================
// INITIALIZATION
// ==============================

async function initializeProducts() {
  await loadProductOptions();
  await loadProducts();
}

initializeProducts();
