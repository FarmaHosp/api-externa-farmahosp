import express from "express";

const app = express();

const prescricoes = [
  {
    id_externo: 22,
    leito_id: 12,
    medicamentos: [
      { nome: "Dipirona 500mg", quantidade: 2 }
    ]
  },
  {
    id_externo: 25,
    leito_id: 15,
    medicamentos: [
      { nome: "Amoxicilina 500mg", quantidade: 2 }
    ]
  },
  {
    id_externo: 26,
    leito_id: 16,
    medicamentos: [
      { nome: "Omeprazol 20mg", quantidade: 1 }
    ]
  },
  {
    id_externo: 27,
    leito_id: 4,
    medicamentos: [
      { nome: "Paracetamol 750mg", quantidade: 3 },
      { nome: "Ibuprofeno 600mg", quantidade: 2 }
    ]
  },
  {
    id_externo: 28,
    leito_id: 8,
    medicamentos: [
      { nome: "Ceftriaxona 1g", quantidade: 1 },
      { nome: "Dipirona 500mg", quantidade: 2 }
    ]
  },
  {
    id_externo: 29,
    leito_id: 19,
    medicamentos: [
      { nome: "Losartana 50mg", quantidade: 1 },
      { nome: "Hidroclorotiazida 25mg", quantidade: 1 }
    ]
  },
  {
    id_externo: 30,
    leito_id: 3,
    medicamentos: [
      { nome: "Azitromicina 500mg", quantidade: 1 },
      { nome: "Prednisona 20mg", quantidade: 2 },
      { nome: "Omeprazol 20mg", quantidade: 1 }
    ]
  },
  {
    id_externo: 31,
    leito_id: 10,
    medicamentos: [
      { nome: "Enoxaparina 40mg", quantidade: 1 },
      { nome: "Ondansetrona 8mg", quantidade: 2 }
    ]
  },
  {
    id_externo: 32,
    leito_id: 7,
    medicamentos: [
      { nome: "Dipirona 500mg", quantidade: 0 }
    ]
  }
];

const enviadas = new Set<string>();
let indice = 0;
let timer: NodeJS.Timeout;

async function enviarProxima() {
  if (indice >= prescricoes.length) {
    clearInterval(timer);
    console.log("Todas as prescrições foram processadas. Envios encerrados.");
    return;
  }

  const item = prescricoes[indice];
  indice++;

  const chave = `${item.id_externo}-${item.leito_id}`;
  if (enviadas.has(chave)) {
    console.warn(`Aviso: A prescrição ${item.id_externo} já foi enviada para o leito ${item.leito_id}.`);
    return;
  }

  try {
    const res = await fetch("https://farmahosp-bh74.onrender.com/prescricoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...item, data_emissao: new Date().toISOString() })
    });

    if (res.ok) {
      enviadas.add(chave);
      console.log(`Prescrição ${item.id_externo} enviada para o leito ${item.leito_id} (${res.status})`);
    }
  } catch {}
}

app.get("/prescricoes", (_req, res) => res.json(prescricoes));

app.listen(3000, () => {
  enviarProxima();
  timer = setInterval(enviarProxima, 300_000);
});