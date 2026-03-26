const switchers = [...document.querySelectorAll(".switcher")];

switchers.forEach((item) => {
  item.addEventListener("click", function() {
    switchers.forEach((button) => button.parentElement.classList.remove("is-active"));
    this.parentElement.classList.add("is-active");
  });
});

const formLogin = document.querySelector(".form-login");
const btnLogin = document.querySelector(".btn-login");

if (formLogin) {
  formLogin.addEventListener("submit", function(e) {
    e.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value.trim();
    const tipo = document.querySelector('input[name="tipo"]:checked');

    if (!email || !password) {
      AppUtils.toast("Preencha usuario e senha antes de prosseguir.", "warning");
      return;
    }

    if (!tipo) {
      AppUtils.toast("Selecione Admin ou User.", "warning");
      return;
    }

    const usuario = email.toLowerCase();
    const validAdmin = usuario === "admin" && password === "admin123";
    const usuariosUser = {
      fabricio: "123",
      priscila: "priscila123"
    };
    const validUser = Object.prototype.hasOwnProperty.call(usuariosUser, usuario) && usuariosUser[usuario] === password;

    if (tipo.value === "admin" && !validAdmin) {
      AppUtils.toast("Usuario ou senha incorretos para o perfil Admin.", "error");
      return;
    }

    if (tipo.value === "user" && !validUser) {
      AppUtils.toast("Usuario ou senha incorretos para o perfil User. Use Fabricio ou Priscila.", "error");
      return;
    }

    localStorage.setItem("tipoUsuario", tipo.value);
    localStorage.setItem("usuarioEmail", email);

    AppUtils.toast("Login realizado com sucesso.", "success");
    window.setTimeout(() => {
      window.location.href = "home.html";
    }, 350);
  });
}

if (btnLogin) {
  btnLogin.addEventListener("click", function() {
    formLogin.requestSubmit();
  });
}
