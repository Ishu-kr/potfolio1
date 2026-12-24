# Ishu Kumar, AI/ML engineer

My portfolio: https://potfolio1-nu.vercel.app

Plain HTML, CSS and JavaScript. There is no build step: what is in this folder is what goes online.

## See it on your computer

In VS Code, install the **Live Server** extension, right-click `index.html` and choose **Open with Live Server**.

You can also double-click `index.html`. Everything works that way except the picture on the 3D laptop and phone.

## Put it online

Vercel is connected to this repository. Every push to `main` updates the live site in about a minute.

```
git add -A
git commit -m "Describe what changed"
git push origin main
```

To go back to an older version: vercel.com, open the project, **Deployments**, pick an older one, then **Promote to Production**.

## Change something

| What | Where |
| --- | --- |
| Any text on the page | `index.html` |
| Colours, sizes, fonts | top of `styles.css` |
| What the chatbot knows | `PROJECTS`, `JOBS`, `SKILLS` and `NOTES` in `js/robo.js` |
| Resume file | replace `assets/Ishu_Kumar_Resume.pdf` (keep the name) |
| Resume pictures | `assets/img/resume-1.webp` and `resume-2.webp` |
| 3D scenes | `js/stage.js` |
| Hand signs and camera control | `js/hand.js` |
| Buttons, scrolling, demos | `script.js` |

**Add a link to ROBO, GTA PIET or Interview Platform:** in `index.html`, copy the `<p class="links">` line from another project and change the addresses. Then add `live: '...'` or `code: '...'` to the same project in `js/robo.js`, so the chatbot can open it too.

## How it works

- The hand is a 3D model bent by 21 points, the same points MediaPipe tracks on a real hand. A small classifier in `js/hand.js` reads those points, and each letter of the name gets heavier as its score rises.
- **Use your own hand** loads MediaPipe in the browser. The video never leaves the device.
- The chatbot is a small search model that runs in the page. It needs no server and no API key.

## Credits

Three.js, GSAP and Lenis for animation, the Anek typeface by Ek Type, a hand model from WebXR Input Profiles and a face model from MediaPipe. Licences are in `vendor/LICENSES.md` and `assets/fonts/OFL.txt`.
