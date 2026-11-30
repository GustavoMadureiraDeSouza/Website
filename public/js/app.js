const API_URL = "/api/customers";

let customers = [];

const tableBody = document.getElementById("customersTableBody");
const totalCustomers = document.getElementById("totalCustomers");
const customerModal = document.getElementById("customerModal");
const customerForm = document.getElementById("customerForm");
const notification = document.getElementById("notification");

const addressFields = [
  "addressType",
  "addressStreet",
  "addressNumber",
  "addressNeighborhood",
  "addressCity",
  "addressState",
  "addressZipCode",
];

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
// LOAD CUSTOMERS
// ==============================

async function loadCustomers() {
  try {
    const response = await fetch(API_URL);
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Error loading customers.");
    }

    customers = result.data;

    renderCustomers(customers);
  } catch (error) {
    console.error(error);

    totalCustomers.textContent = "—";

    tableBody.innerHTML = `
            <tr>
                <td colspan="7">Erro ao carregar clientes.</td>
            </tr>
        `;

    showNotification("Não foi possível carregar os clientes.", "error");
  }
}

// ==============================
// RENDER CUSTOMERS
// ==============================

function renderCustomers(data) {
  // Always show the total number of registered customers
  totalCustomers.textContent = customers.length;

  if (data.length === 0) {
    tableBody.innerHTML = `
            <tr>
                <td colspan="7">Nenhum cliente encontrado.</td>
            </tr>
        `;
    return;
  }

  tableBody.innerHTML = data
    .map(
      (customer) => `
        <tr>
            <td>${escapeHTML(customer.id)}</td>
            <td>${escapeHTML(customer.nome)}</td>
            <td>${escapeHTML(customer.email)}</td>
            <td>${escapeHTML(customer.telefone)}</td>
            <td>${escapeHTML(customer.cidade)}</td>
            <td>${escapeHTML(customer.estado)}</td>
            <td>
                <div class="action-buttons">
                    <button
                        class="btn-edit"
                        data-action="edit"
                        data-id="${escapeHTML(customer.id)}">
                        Editar
                    </button>

                    <button
                        class="btn-delete"
                        data-action="delete"
                        data-id="${escapeHTML(customer.id)}">
                        Excluir
                    </button>
                </div>
            </td>
        </tr>
    `,
    )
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

function openModal(customer = null) {
  customerForm.reset();

  document.getElementById("customerId").value = "";

  const isEditing = customer !== null;

  document.getElementById("modalTitle").textContent = isEditing
    ? "Editar cliente"
    : "Novo cliente";

  document.querySelector('#customerForm button[type="submit"]').textContent =
    isEditing ? "Atualizar cliente" : "Salvar cliente";

  // Enable address fields
  addressFields.forEach((fieldId) => {
    document.getElementById(fieldId).disabled = false;
  });

  if (isEditing) {
    // Customer information
    document.getElementById("customerId").value = customer.id;
    document.getElementById("customerName").value = customer.nome || "";
    document.getElementById("customerEmail").value = customer.email || "";
    document.getElementById("customerPhone").value = customer.telefone || "";
    document.getElementById("customerCity").value = customer.cidade || "";
    document.getElementById("customerState").value = customer.estado || "";

    // Address information
    document.getElementById("addressType").value =
      customer.address_type || "Residencial";

    document.getElementById("addressStreet").value = customer.logradouro || "";

    document.getElementById("addressNumber").value = customer.numero || "";

    document.getElementById("addressNeighborhood").value =
      customer.bairro || "";

    document.getElementById("addressCity").value = customer.address_city || "";

    document.getElementById("addressState").value =
      customer.address_state || "";

    document.getElementById("addressZipCode").value = customer.cep || "";
  }

  customerModal.classList.add("show");
}

// ==============================
// CLOSE MODAL
// ==============================

function closeModal() {
  customerModal.classList.remove("show");

  addressFields.forEach((fieldId) => {
    document.getElementById(fieldId).disabled = false;
  });

  customerForm.reset();
  document.getElementById("customerId").value = "";
}

// ==============================
// SAVE CUSTOMER
// ==============================

customerForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const customerId = document.getElementById("customerId").value;
  const isEditing = Boolean(customerId);

  const customerData = {
    nome: document.getElementById("customerName").value.trim(),
    email: document.getElementById("customerEmail").value.trim(),
    telefone: document.getElementById("customerPhone").value.trim(),
    cidade: document.getElementById("customerCity").value.trim(),
    estado: document.getElementById("customerState").value.trim().toUpperCase(),

    endereco: {
      tipo: document.getElementById("addressType").value,
      logradouro: document.getElementById("addressStreet").value.trim(),
      numero: document.getElementById("addressNumber").value.trim(),
      bairro: document.getElementById("addressNeighborhood").value.trim(),
      cidade: document.getElementById("addressCity").value.trim(),
      estado: document
        .getElementById("addressState")
        .value.trim()
        .toUpperCase(),
      cep: document.getElementById("addressZipCode").value.trim(),
    },
  };

  const url = isEditing ? `${API_URL}/${customerId}` : API_URL;

  const method = isEditing ? "PUT" : "POST";

  try {
    const response = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(customerData),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Operation failed.");
    }

    closeModal();

    showNotification(
      isEditing
        ? "Cliente atualizado com sucesso!"
        : "Cliente cadastrado com sucesso!",
    );

    await loadCustomers();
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

  const customerId = Number(button.dataset.id);
  const action = button.dataset.action;

  const customer = customers.find((item) => Number(item.id) === customerId);

  if (!customer) return;

  // EDIT CUSTOMER
  if (action === "edit") {
    openModal(customer);
    return;
  }

  // DELETE CUSTOMER
  if (action === "delete") {
    const confirmed = confirm(
      `Deseja realmente excluir o cliente ${customer.nome}?`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`${API_URL}/${customerId}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Error deleting customer.");
      }

      showNotification("Cliente excluído com sucesso!");

      await loadCustomers();
    } catch (error) {
      console.error(error);
      showNotification(error.message, "error");
    }
  }
});

// ==============================
// SEARCH CUSTOMERS
// ==============================

document.getElementById("searchCustomer").addEventListener("input", (event) => {
  const search = event.target.value.toLowerCase().trim();

  const filteredCustomers = customers.filter(
    (customer) =>
      String(customer.nome).toLowerCase().includes(search) ||
      String(customer.email).toLowerCase().includes(search) ||
      String(customer.cidade).toLowerCase().includes(search),
  );

  renderCustomers(filteredCustomers);
});

// ==============================
// BUTTON EVENTS
// ==============================

document
  .getElementById("addCustomerButton")
  .addEventListener("click", () => openModal());

document
  .getElementById("closeModalButton")
  .addEventListener("click", closeModal);

document.getElementById("cancelButton").addEventListener("click", closeModal);

customerModal.addEventListener("click", (event) => {
  if (event.target === customerModal) {
    closeModal();
  }
});

// ==============================
// INITIALIZATION
// ==============================

loadCustomers();
