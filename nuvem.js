/* Login do site e sincronização dos dados do orçamento com o Supabase.
   O app continua gravando no navegador (funciona sem internet); daqui a cópia local é enviada ao banco e as
   mudanças de outros aparelhos são trazidas e juntadas com mesclar.js. Gravação no banco é condicional à versão
   (quem gravou por último não apaga o outro: perde a corrida, busca, junta e tenta de novo). */
(function(){
  "use strict";
  var SB = "https://jlxbeatbnqpildyrpawf.supabase.co", CHAVE_PUB = "sb_publishable_VqNy1Cj8N3HXom6e_ANyVw_a_Btj7mb", DOMINIO = "financeiro.local";
  var config = window.LASTRO_CONFIG;
  if(config && config.ambiente === "homologacao"){
    if(!config.url || !config.chavePublica || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url) || config.url === SB) throw new Error("Configure um projeto Supabase exclusivo de homologação.");
    SB = config.url; CHAVE_PUB = config.chavePublica;
  }
  var K_SESSAO = "financeiro-sessao", K_SYNC = "financeiro-sync";
  var app = window.orcamentoApp;
  if(!app) return;

  function ler(k){ try{ return JSON.parse(localStorage.getItem(k) || "null"); }catch(e){ return null; } }
  function gravar(k, v){ try{ if(v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function $(i){ return document.getElementById(i); }

  /* ---------- sessão ---------- */
  var sessao = ler(K_SESSAO);
  function guardarSessao(r){
    sessao = {access_token:r.access_token, refresh_token:r.refresh_token, expira:Date.now() + (r.expires_in - 60) * 1000};
    gravar(K_SESSAO, sessao);
  }
  function auth(tipo, corpo){
    return fetch(SB + "/auth/v1/token?grant_type=" + tipo, {method:"POST", headers:{apikey:CHAVE_PUB, "Content-Type":"application/json"}, body:JSON.stringify(corpo)})
      .then(function(r){ return r.json().then(function(j){ if(!r.ok){ var e = new Error(j.error_description || j.msg || "falha"); e.status = r.status; throw e; } return j; }); });
  }
  function renovar(){
    return auth("refresh_token", {refresh_token:sessao.refresh_token}).then(guardarSessao, function(e){
      if(e.status === 400 || e.status === 401){ sair(true); }
      throw e;
    });
  }
  function api(caminho, opc, jaRenovou){
    if(!sessao) return Promise.reject(new Error("sem sessão"));
    var antes = Date.now() > sessao.expira ? renovar() : Promise.resolve();
    return antes.then(function(){
      opc = opc || {};
      var h = {apikey:CHAVE_PUB, Authorization:"Bearer " + sessao.access_token, "Content-Type":"application/json"};
      for(var k in (opc.headers || {})) h[k] = opc.headers[k];
      return fetch(SB + "/rest/v1/" + caminho, {method:opc.method || "GET", headers:h, body:opc.body});
    }).then(function(r){
      if(r.status === 401 && !jaRenovou) return renovar().then(function(){ return api(caminho, opc, true); });
      if(!r.ok) return r.text().then(function(t){ throw new Error(r.status + " " + t); });
      return r.status === 204 ? null : r.text().then(function(t){ return t ? JSON.parse(t) : null; });
    });
  }
  function sair(expirou){
    sessao = null; gravar(K_SESSAO, null);
    telaLogin(expirou ? "Sua sessão expirou. Entre de novo." : "");
  }

  /* ---------- indicador ao lado do "Salvo" ---------- */
  var el = null;
  function estado(tipo, texto, titulo){
    if(!el){
      var s = $("salvo"); if(!s) return;
      el = document.createElement("span"); el.className = "salvo"; el.id = "nuvem"; el.setAttribute("role", "status");
      el.style.cursor = "pointer";
      el.innerHTML = "<i></i><span></span>";
      el.addEventListener("click", function(){
        if(confirm("Nuvem: " + el.title + "\n\nSair da conta neste aparelho? (os dados continuam no banco)")) sair();
        else sincronizar();
      });
      s.parentNode.insertBefore(el, s.nextSibling);
    }
    el.dataset.estado = tipo; el.lastChild.textContent = texto; el.title = titulo || texto;
  }
  function hora(){ var h = new Date(); return String(h.getHours()).padStart(2, "0") + ":" + String(h.getMinutes()).padStart(2, "0"); }

  /* ---------- sincronização ---------- */
  var rodando = false, deNovo = false, timer = null;
  function agendar(ms){ clearTimeout(timer); timer = setTimeout(sincronizar, ms == null ? 1500 : ms); }
  function sincronizar(){
    if(!sessao || app.somenteLeitura()) return Promise.resolve();
    if(rodando){ deNovo = true; return Promise.resolve(); }
    rodando = true; deNovo = false;
    estado("pendente", "Nuvem…", "Sincronizando com o banco");
    return rodada(0).then(function(){
      estado("salvo", "Nuvem " + hora(), "Sincronizado com o banco às " + hora() + ". Toque para sincronizar agora.");
    }, function(e){
      var off = !navigator.onLine || e instanceof TypeError;
      estado(off ? "pendente" : "erro", off ? "Sem internet" : "Erro na nuvem",
        off ? "Sem conexão: tudo fica gravado neste aparelho e vai para o banco quando a internet voltar." : "Erro ao sincronizar: " + e.message);
      if(sessao) agendar(off ? 15000 : 30000);
    }).then(function(){ rodando = false; if(deNovo) agendar(300); });
  }
  function rodada(n){
    if(n > 6) return Promise.reject(new Error("muitas tentativas seguidas"));
    var sync = ler(K_SYNC), localTxt = JSON.stringify(app.dados());
    return api("orcamento?id=eq.principal&select=versao" + (sync ? "" : ",dados")).then(function(l){
      var r = l[0];
      if(!r){
        return api("orcamento", {method:"POST", headers:{Prefer:"return=representation"}, body:JSON.stringify({id:"principal", dados:JSON.parse(localTxt)})})
          .then(function(l2){ gravar(K_SYNC, {versao:l2[0].versao, base:localTxt}); });
      }
      if(sync && r.versao === sync.versao){
        if(localTxt === sync.base) return;
        return enviar(localTxt, r.versao).then(function(ok){ if(!ok) return rodada(n + 1); });
      }
      /* o banco tem versão nova: busca, junta com o que mudou aqui e grava o resultado */
      var dadosRemotos = r.dados ? Promise.resolve(r) : api("orcamento?id=eq.principal&select=versao,dados").then(function(l2){ return l2[0]; });
      return dadosRemotos.then(function(rr){
        /* o banco está num formato mais novo que este app (aba antiga aberta): não dá para ler, e gravar por cima
           apagaria o que a versão nova guardou. Para aqui, sem gravar, até a página ser recarregada. */
        if(rr.dados && typeof rr.dados.versao === "number" && typeof app.versao === "number" && rr.dados.versao > app.versao)
          throw new Error("este app está desatualizado — recarregue a página para atualizar (nada foi gravado)");
        var local = JSON.parse(localTxt);
        var junto = rr.dados;
        if(sync) junto = mesclar(JSON.parse(sync.base), local, rr.dados);
        /* primeiro login neste aparelho: vale o banco; o que já havia aqui vai para o histórico (os ids não batem) */
        else if(!app.semDadosLocais()) guardarConflito(local, "dados deste aparelho antes do primeiro login");
        if(!app.valido(junto)){ junto = rr.dados; guardarConflito(local, "a junção ficou inválida; ficou a versão do banco"); }
        if(JSON.stringify(app.dados()) !== localTxt) return rodada(n + 1);   /* mexeram na tela enquanto buscava */
        if(JSON.stringify(junto) !== localTxt && !app.aplicar(junto)) throw new Error("não consegui abrir os dados do banco — recarregue a página (nada foi gravado)");
        var novoTxt = JSON.stringify(app.dados());
        if(mesclar.igual(JSON.parse(novoTxt), rr.dados)){ gravar(K_SYNC, {versao:rr.versao, base:novoTxt}); return; }
        return enviar(novoTxt, rr.versao).then(function(ok){
          if(!ok){ gravar(K_SYNC, {versao:-1, base:JSON.stringify(rr.dados)}); return rodada(n + 1); }
        });
      });
    });
  }
  function enviar(txt, versao){
    return api("orcamento?id=eq.principal&versao=eq." + versao, {method:"PATCH", headers:{Prefer:"return=representation"}, body:JSON.stringify({dados:JSON.parse(txt)})})
      .then(function(l){
        if(!l.length) return false;   /* outro aparelho gravou antes */
        gravar(K_SYNC, {versao:l[0].versao, base:txt});
        return true;
      });
  }
  function guardarConflito(dados, motivo){
    api("historico", {method:"POST", body:JSON.stringify({dados:dados, motivo:motivo})}).catch(function(){});
  }

  app.aoGravar = function(){ agendar(); };
  window.addEventListener("online", function(){ agendar(200); });
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") agendar(200); });
  /* traz o que outros aparelhos gravaram; não mexe na tela enquanto você digita */
  setInterval(function(){
    var a = document.activeElement;
    if(document.visibilityState === "visible" && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) sincronizar();
  }, 20000);

  /* ---------- tela de login ---------- */
  function telaLogin(msg){
    var t = $("login");
    if(!t){
      t = document.createElement("div"); t.id = "login";
      t.style.cssText = "position:fixed;inset:0;z-index:99999;background:var(--papel);display:flex;align-items:center;justify-content:center;padding:16px";
      t.innerHTML =
        '<form style="width:100%;max-width:320px;display:flex;flex-direction:column;gap:12px;font-family:var(--sans);color:var(--tinta)">' +
        '<h1 style="margin:0 0 8px;font-size:24px">Orçamento</h1>' +
        '<label style="display:flex;flex-direction:column;gap:4px;font-size:14px">Usuário<input name="u" autocomplete="username" autocapitalize="none" required style="font:inherit;font-size:16px;padding:10px;border:1px solid var(--fio-ctl);border-radius:6px;background:var(--papel2)"></label>' +
        '<label style="display:flex;flex-direction:column;gap:4px;font-size:14px">Senha<input name="s" type="password" autocomplete="current-password" required style="font:inherit;font-size:16px;padding:10px;border:1px solid var(--fio-ctl);border-radius:6px;background:var(--papel2)"></label>' +
        '<button style="font:inherit;font-weight:700;padding:12px;border:0;border-radius:6px;background:var(--gera);color:#fff;cursor:pointer">Entrar</button>' +
        '<p role="alert" style="margin:0;min-height:1.4em;font-size:14px;color:var(--drena)"></p></form>';
      document.body.appendChild(t);
      var f = t.querySelector("form");
      f.addEventListener("submit", function(e){
        e.preventDefault();
        var aviso = f.querySelector("p"), b = f.querySelector("button");
        aviso.textContent = ""; b.disabled = true; b.textContent = "Entrando…";
        auth("password", {email:f.u.value.trim().toLowerCase() + "@" + DOMINIO, password:f.s.value}).then(function(r){
          guardarSessao(r); f.s.value = ""; t.style.display = "none"; document.documentElement.style.overflow = "";
          sincronizar();
          if(window.nuvem.aoEntrar) window.nuvem.aoEntrar();
        }, function(e){
          aviso.textContent = e instanceof TypeError ? "Sem internet. Conecte-se para entrar." : "Usuário ou senha incorretos.";
        }).then(function(){ b.disabled = false; b.textContent = "Entrar"; });
      });
    }
    t.querySelector("p").textContent = msg || "";
    t.style.display = "flex"; document.documentElement.style.overflow = "hidden";
    t.querySelector("input").focus();
  }

  /* para whatsapp.js (lista "A conferir" e situação do robô) */
  window.nuvem = {api:api, logado:function(){ return !!sessao; }, aoEntrar:null, agendar:agendar, sincronizar:sincronizar, sair:sair};
  if(sessao) sincronizar(); else telaLogin();
  if("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
})();
