# Strati

Diario alimentare da aggiungere alla schermata Home. Scrivi, detta o fotografa quello che mangi e Gemini o Claude (con una tua chiave) stima calorie, macro, fibre, zuccheri, saturi e sale.

È una pagina statica: il diario e la chiave API restano sul telefono di chi la usa. In questo repository non ci sono dati personali né chiavi, e non vanno aggiunti.

`claude.js` si ricompila da `src/claude.js` con `npm install && npm run build`.

## Valori nutrizionali

I valori per 100 g vengono dalla [tabella Ciqual 2025](https://doi.org/10.5281/zenodo.17550133) di Anses, licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Selezione e traduzione italiana dei nomi sono di Strati. L'AI riconosce alimenti e grammi; l'app abbina da sola le righe sicure, il resto resta una stima segnata come tale. `tabella.js` si ricrea con `src/tabella/tabella.py`.
