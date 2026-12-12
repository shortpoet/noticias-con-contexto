function display(id, text) {
  document.getElementById(id).textContent = text;
}

async function checkBrowser() {
  display("secure", window.isSecureContext ? "Yes" : "No");
  const credential = window.PublicKeyCredential;
  display("webauthn", credential ? "Yes" : "No");
  if (!window.isSecureContext) return "A secure context is required.";
  if (typeof credential?.getClientCapabilities !== "function") {
    return "This browser does not expose the capability query.";
  }
  try {
    const capabilities = await credential.getClientCapabilities();
    const prf = capabilities["extension:prf"];
    if (typeof prf !== "boolean")
      return "The browser omitted its PRF capability.";
    display("prf", prf ? "Yes" : "No");
    return "The report describes browser support for the pseudo-random function (PRF) extension.";
  } catch {
    return "The browser could not complete its capability query.";
  }
}

display("status", await checkBrowser());
