// Detector de termos de oftalmologia mal transcritos — versão do navegador.
//
// Precisa dar EXATAMENTE o mesmo resultado que app/vocabulario.py. Dois
// detectores que discordam são piores que um só: o celular diria uma coisa e
// o computador outra sobre o mesmo texto.
//
// Por isso a semelhança entre palavras usa o mesmo algoritmo do difflib do
// Python (SequenceMatcher.ratio), reimplementado aqui, e não uma distância de
// edição qualquer — que daria números parecidos mas não iguais.
//
// O vocabulário é injetado em DADOS por tools/gerar_pagina_celular.py, lendo
// o mesmo app/vocabulario.py. Uma fonte só.

(function (raiz) {
  'use strict';

  // ---- SequenceMatcher.ratio, como no difflib -----------------------------

  function maiorTrecho(a, b, b2j, alo, ahi, blo, bhi) {
    let melhorI = alo, melhorJ = blo, melhorTam = 0;
    let j2len = new Map();

    for (let i = alo; i < ahi; i++) {
      const novo = new Map();
      const posicoes = b2j.get(a[i]) || [];
      for (const j of posicoes) {
        if (j < blo) continue;
        if (j >= bhi) break;
        const k = (j2len.get(j - 1) || 0) + 1;
        novo.set(j, k);
        if (k > melhorTam) {
          melhorI = i - k + 1;
          melhorJ = j - k + 1;
          melhorTam = k;
        }
      }
      j2len = novo;
    }
    return [melhorI, melhorJ, melhorTam];
  }

  function tamanhoCasado(a, b) {
    const b2j = new Map();
    for (let i = 0; i < b.length; i++) {
      if (!b2j.has(b[i])) b2j.set(b[i], []);
      b2j.get(b[i]).push(i);
    }

    let total = 0;
    const fila = [[0, a.length, 0, b.length]];
    while (fila.length) {
      const [alo, ahi, blo, bhi] = fila.pop();
      const [i, j, k] = maiorTrecho(a, b, b2j, alo, ahi, blo, bhi);
      if (k) {
        total += k;
        if (alo < i && blo < j) fila.push([alo, i, blo, j]);
        if (i + k < ahi && j + k < bhi) fila.push([i + k, ahi, j + k, bhi]);
      }
    }
    return total;
  }

  // Ordem dos argumentos importa: o difflib compara (termo, palavra digitada).
  function semelhanca(termo, palavra) {
    const total = termo.length + palavra.length;
    if (total === 0) return 1;
    return (2 * tamanhoCasado(termo, palavra)) / total;
  }

  // ---- Normalização -------------------------------------------------------

  function semAcento(texto) {
    return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  const MARCADOR = '## Termos a conferir';

  function semTabela(texto) {
    const pos = texto.indexOf(MARCADOR);
    if (pos === -1) return texto;
    const corte = texto.lastIndexOf('\n---', pos);
    return texto.slice(0, corte !== -1 ? corte : pos);
  }

  // ---- Detecção -----------------------------------------------------------

  const PALAVRA = /[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{3,}/g;

  function suspeitos(texto, corte) {
    corte = corte || 0.78;
    texto = semTabela(texto);

    const dados = raiz.DADOS_VOCABULARIO;
    const simples = new Map();
    for (const termo of dados.termos) {
      if (termo.indexOf(' ') === -1) simples.set(semAcento(termo), termo);
    }
    const ignorar = new Set(dados.ignorar);

    const achados = [];
    const vistos = new Set();
    const normalizado = semAcento(texto);

    // Confusões já observadas, da mais longa para a mais curta: "cistaneo"
    // precisa ganhar de "cistane", senão as duas disparam no mesmo trecho.
    const expressoes = Object.keys(dados.confusoes).sort((a, b) => b.length - a.length);
    for (const expressao of expressoes) {
      if (normalizado.indexOf(expressao) === -1) continue;
      let coberta = false;
      for (const ja of vistos) {
        if (ja.indexOf(expressao) !== -1) { coberta = true; break; }
      }
      if (coberta) continue;
      achados.push([expressao, dados.confusoes[expressao]]);
      vistos.add(expressao);
    }

    const encontradas = texto.match(PALAVRA) || [];
    for (const bruta of encontradas) {
      const chave = semAcento(bruta);
      if (simples.has(chave) || ignorar.has(chave) || vistos.has(chave)) continue;

      let coberta = false;
      for (const ja of vistos) {
        if (ja.split(' ').indexOf(chave) !== -1) { coberta = true; break; }
      }
      if (coberta) continue;

      let melhor = null, melhorValor = corte;
      for (const [normal, original] of simples) {
        const valor = semelhanca(normal, chave);
        if (valor >= melhorValor) { melhorValor = valor; melhor = original; }
      }
      if (melhor) {
        achados.push([bruta, melhor]);
        vistos.add(chave);
      }
    }

    return achados;
  }

  raiz.Detector = { suspeitos, semelhanca, semAcento, semTabela };
})(typeof globalThis !== 'undefined' ? globalThis : window);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = globalThis.Detector;
}
