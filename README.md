# AyOS — Interactive Desktop Portfolio

An interactive desktop-style personal portfolio for **Aycan Kurt**, built with HTML, CSS, and vanilla JavaScript. The site presents software projects, background, skills, and contact links through a playful desktop-inspired interface.

## Features

- Desktop-inspired interface with interactive windows and application shortcuts
- About Me, Projects, and Contact sections
- Downloadable CV
- To-do list with browser-based local storage
- Mini-games: Minesweeper, Snake, and Solitaire
- Additional desktop-style interactions and personalization

## Technology

HTML5, CSS3, JavaScript, and Tailwind CSS (browser CDN on selected pages). There is no backend and no build tool.

## Running locally

Open `index.html` in a browser, or serve this folder with a local HTTP server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000/`.

## Deploying to Vercel

1. Create a GitHub repository containing the files in this folder, with `index.html` at the repository root.
2. Import the repository at [Vercel](https://vercel.com/new).
3. Set **Framework Preset** to **Other** and **Root Directory** to `./`.
4. No install or build command is required. Leave **Build Command** unset and use the project root as the static output directory.
5. Deploy and test all desktop apps, external links, and the CV download.

## Notes

- Tasks and some interface preferences are saved only in the visitor's browser.
- The contact page provides direct email and social links; it is not backed by a server-side form.
- Some pages use the Tailwind browser CDN and therefore need an internet connection for their generated utility styles.
- The camera/media experience may request browser permissions and needs HTTPS or localhost.
- `Aycan_Kurt_CV.pdf` is publicly accessible when the website is deployed. Review the PDF before sharing the site.

## License

No open-source license has been specified. All rights reserved unless indicated otherwise.
