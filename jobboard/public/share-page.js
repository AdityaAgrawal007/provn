// share.html: the window Northwind's "Fill from Provn" button opens.
import { showShare } from "./share.js";

await showShare(document.querySelector("#share"));
window.close();
