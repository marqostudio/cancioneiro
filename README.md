# Cancioneiro de piano

Aplicação pessoal para tocar canções ao piano: escolhes uma canção e ligas as partes (melodia, acordes de guitarra, piano). A folha, o som, a dedilhação e o PDF são gerados no navegador.

- **Aprender:** a página mostra a próxima nota e espera que a toques, ouvindo pelo microfone ou por um piano digital (MIDI).
- **Importar:** MusicXML, ABC ou MIDI.
- **Guardar:** favoritos e canções importadas ficam no navegador; há cópia de segurança em ficheiro.

Ficheiros:
- `index.html` — interface
- `engine.js` — teoria musical, arranjos, dedilhação, ABC e áudio
- `catalog.js` — canções de domínio público
- `importers.js` — leitura de ABC, MusicXML e MIDI
- bibliotecas: abcjs, jsPDF, fflate

Publicado com GitHub Pages (branch `main`, pasta raiz).
