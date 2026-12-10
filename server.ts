import express from "express";
// ---------------------------------------------------------------------------
const LEITO_MIN = 1;
const LEITO_MAX = 10;

// Leitos ocupados pelas prescrições do seed.sql: 1001 (leito 1) e 1002 (leito 2)
const LEITOS_DO_SEED = new Set([1, 2]);

// Catálogo de referência (mesmos nomes do seed.sql, ids = ordem de inserção).
const MEDICAMENTOS: Record<number, string> = {
  1: "Dipirona Sódica 500mg/mL Ampola 2mL",
  2: "Paracetamol 750mg Comprimido",
  3: "Omeprazol 40mg Frasco-Ampola",
  4: "Ceftriaxona Sódica 1g Frasco-Ampola IV",
  5: "Ondansetrona 2mg/mL Ampola 2mL",
  6: "Soro Fisiológico 0,9% Bolsa 500mL",
  7: "Ringer Lactato Bolsa 500mL",
  8: "Enoxaparina Sódica 40mg/0,4mL Seringa",
  9: "Heparina Sódica 5000UI/0,25mL Ampola",
  10: "Tramadol Cloridrato 50mg/mL Ampola",
  11: "Morfina Sulfato 10mg/mL Ampola 1mL",
  12: "Fentanila 0,05mg/mL Ampola 10mL",
  // Itens bloqueados, usados nos casos de dispensação parcial
  77: "Albumina Humana 20% Frasco 50mL",                 // estoque zerado
  78: "Imunoglobulina Humana 5g Frasco-Ampola IV",        // estoque zerado
  82: "Diazepam 5mg/mL Ampola 2mL",                       // lote vencido
};

type Setor = "UTI_ADULTO" | "ENFERMARIA" | "CLINICA_MEDICA";

// Contrato do POST /prescricoes da API: cada item leva só o id do medicamento e a quantidade.
// O nome do medicamento é buscado no banco pela própria API.
interface ItemPrescricao {
  id: number; // id do medicamento
  quantidade: number;
}

interface Prescricao {
  id_externo: number;
  leito_id: number;
  paciente: string;
  setor: Setor;
  medicamentos: ItemPrescricao[];
}

const PARTICULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

// "  joão   BATISTA da silva " -> "João Batista da Silva"
function padronizarNome(nome: string): string {
  return nome
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(" ")
    .map((parte, i) =>
      i > 0 && PARTICULAS.has(parte) ? parte : parte.charAt(0).toUpperCase() + parte.slice(1)
    )
    .join(" ");
}

// Chave para comparar nomes ignorando acento e caixa
function chaveNome(nome: string): string {
  return nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Leitos do simulador: 3 a 10 (os leitos 1 e 2 são do seed).
// As prescrições 27, 29 e 30 são casos de dispensação PARCIAL (itens com estoque + item bloqueado).
const prescricoesBase: Prescricao[] = [
  {
    id_externo: 22,
    leito_id: 3,
    paciente: "Carlos Eduardo Silva",
    setor: "CLINICA_MEDICA",
    medicamentos: [
      { id: 1, quantidade: 2 }
    ]
  },
  {
    id_externo: 25,
    leito_id: 4,
    paciente: "Mariana Souza Costa",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 2, quantidade: 2 }
    ]
  },
  {
    id_externo: 26,
    leito_id: 5,
    paciente: "João Pedro Almeida",
    setor: "ENFERMARIA",
    medicamentos: [
      { id: 3, quantidade: 1 }
    ]
  },
  {
    // PARCIAL: Ceftriaxona e Ondansetrona têm estoque; Imunoglobulina está com estoque zerado
    id_externo: 27,
    leito_id: 6,
    paciente: "Ana Beatriz Oliveira",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 4, quantidade: 3 },
      { id: 5, quantidade: 2 },
      { id: 78, quantidade: 1 }
    ]
  },
  {
    id_externo: 28,
    leito_id: 7,
    paciente: "Roberto Mendes Lima",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 6, quantidade: 1 },
      { id: 1, quantidade: 2 }
    ]
  },
  {
    // PARCIAL: Ringer e Enoxaparina têm estoque; Albumina está com estoque zerado
    id_externo: 29,
    leito_id: 8,
    paciente: "Fernanda Rocha Santos",
    setor: "CLINICA_MEDICA",
    medicamentos: [
      { id: 7, quantidade: 1 },
      { id: 8, quantidade: 1 },
      { id: 77, quantidade: 1 }
    ]
  },
  {
    // PARCIAL: Heparina, Tramadol e Omeprazol têm estoque; Diazepam está com o lote vencido
    id_externo: 30,
    leito_id: 9,
    paciente: "Lucas Pereira Martins",
    setor: "UTI_ADULTO",
    medicamentos: [
      { id: 9, quantidade: 1 },
      { id: 10, quantidade: 2 },
      { id: 3, quantidade: 1 },
      { id: 82, quantidade: 2 }
    ]
  },
  {
    id_externo: 32,
    leito_id: 10,
    paciente: "Rafael Nogueira Dias",
    setor: "ENFERMARIA",
    medicamentos: [
      // quantidade 0 mantida de propósito (caso de teste de rejeição pela API;
      // como é recusada, o leito 10 continua livre)
      { id: 1, quantidade: 0 }
    ]
  }
];

// Nomes de pacientes sempre padronizados
const prescricoes: Prescricao[] = prescricoesBase.map((p) => ({
  ...p,
  paciente: padronizarNome(p.paciente),
}));

function validarPrescricoes(lista: Prescricao[]): void {
  const ids = new Set<number>();
  const leitos = new Set<number>();
  const pacientes = new Set<string>();
  const erros: string[] = [];

  for (const p of lista) {
    const rotulo = `Prescrição ${p.id_externo}`;

    if (ids.has(p.id_externo)) erros.push(`${rotulo}: id_externo repetido`);
    ids.add(p.id_externo);

    if (!Number.isInteger(p.leito_id) || p.leito_id < LEITO_MIN || p.leito_id > LEITO_MAX) {
      erros.push(`${rotulo}: leito_id ${p.leito_id} fora do intervalo ${LEITO_MIN}-${LEITO_MAX}`);
    }
    if (LEITOS_DO_SEED.has(p.leito_id)) {
      erros.push(`${rotulo}: leito ${p.leito_id} já é usado por uma prescrição do seed`);
    }
    if (leitos.has(p.leito_id)) erros.push(`${rotulo}: leito ${p.leito_id} já ocupado por outro paciente`);
    leitos.add(p.leito_id);

    const chave = chaveNome(p.paciente);
    if (pacientes.has(chave)) erros.push(`${rotulo}: paciente "${p.paciente}" repetido`);
    pacientes.add(chave);

    const idsMed = new Set<number>();
    for (const m of p.medicamentos) {
      if (!(m.id in MEDICAMENTOS)) erros.push(`${rotulo}: medicamento ${m.id} fora do catálogo`);
      if (idsMed.has(m.id)) erros.push(`${rotulo}: medicamento ${m.id} repetido na mesma prescrição`);
      idsMed.add(m.id);
      if (m.quantidade <= 0) {
        console.warn(`Aviso: ${rotulo} com quantidade ${m.quantidade} para "${MEDICAMENTOS[m.id]}" (esperado: rejeição pela API).`);
      }
    }
  }

  if (erros.length > 0) {
    throw new Error("Prescrições inválidas:\n - " + erros.join("\n - "));
  }
}

validarPrescricoes(prescricoes);

const app = express();

const enviadas = new Set<string>();
const leitosEnviados = new Set<number>(); // leitos já ocupados por uma prescrição enviada
const MAX_TENTATIVAS = 3;
const tentativas = new Map<number, number>(); // id_externo -> tentativas já feitas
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

  // Nunca sobrescreve um leito: se já enviou uma prescrição para ele, não envia outra
  if (leitosEnviados.has(item.leito_id)) {
    console.warn(`Aviso: leito ${item.leito_id} já ocupado. Prescrição ${item.id_externo} não enviada.`);
    return;
  }

  const payload = { ...item, data_emissao: new Date().toISOString() };

  // Erro transitório (API dormindo no Render, 5xx, rede): tenta a mesma prescrição de novo
  const tentarDeNovo = (motivo: string) => {
    const feitas = (tentativas.get(item.id_externo) ?? 0) + 1;
    tentativas.set(item.id_externo, feitas);
    if (feitas < MAX_TENTATIVAS) {
      indice--; // repete a mesma prescrição no próximo ciclo
      console.warn(`Prescrição ${item.id_externo}: ${motivo}. Nova tentativa (${feitas}/${MAX_TENTATIVAS}) no próximo ciclo.`);
    } else {
      console.error(`Prescrição ${item.id_externo}: ${motivo}. Desistindo após ${feitas} tentativas.`);
    }
  };

  try {
    const res = await fetch("https://farmahosp-bh74.onrender.com/prescricoes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60_000) // folga para a API acordar
    });

    if (res.ok) {
      enviadas.add(chave);
      leitosEnviados.add(item.leito_id);
      console.log(`Prescrição ${item.id_externo} enviada para o leito ${item.leito_id} (${res.status})`);
      return;
    }

    // Mostra o motivo que a API devolveu, que é o que explica a recusa
    const corpo = await res.text().catch(() => "");
    console.warn(
      `Prescrição ${item.id_externo} (leito ${item.leito_id}) rejeitada pela API (${res.status}): ${corpo || "(sem corpo)"}\n` +
      `Payload enviado: ${JSON.stringify(payload)}`
    );
    if (res.status >= 500) tentarDeNovo(`erro do servidor ${res.status}`);
  } catch (erro) {
    tentarDeNovo(`falha de rede/timeout (${erro instanceof Error ? erro.message : String(erro)})`);
  }
}

app.get("/prescricoes", (_req, res) => res.json(prescricoes));

app.listen(3000, () => {
  enviarProxima();
  timer = setInterval(enviarProxima, 180_000);
});
