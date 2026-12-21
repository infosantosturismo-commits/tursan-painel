// Tursan · cadastro de acessos (só a diretoria usa, exceto o primeiro acesso e o uso de código)
import { createClient } from "npm:@supabase/supabase-js@2";

const GARAGENS = ["Paciência", "Curicica", "Resende"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const resp = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const erro = (msg: string, status = 400) => resp({ erro: msg }, status);

// códigos de uso único para criar senha nova (guardados só como hash)
const ALF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const normCod = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "");
async function hashCod(c: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tursan:" + normCod(c)));
  return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, "0")).join("");
}
function novoCodigo() {
  const r = crypto.getRandomValues(new Uint8Array(10));
  const c = Array.from(r).map((x) => ALF[x % ALF.length]).join("");
  return c.slice(0, 5) + "-" + c.slice(5);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return erro("Use POST.", 405);

  const adm = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return erro("Pedido inválido."); }
  const acao = String(b.acao || "");
  const email = String(b.email || "").trim().toLowerCase();
  const nome = String(b.nome || "").trim().slice(0, 80);
  const senha = String(b.senha || "");
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);

  // ---------- primeiro acesso: cria a primeira conta da diretoria ----------
  if (acao === "primeiro_admin") {
    const { data: existe } = await adm.rpc("tursan_existe_admin");
    if (existe) return erro("A diretoria já foi cadastrada. Entre com o seu e-mail e a sua senha.", 409);
    if (!nome || !emailOk) return erro("Confira o nome e o e-mail.");
    const { data: idExistente } = await adm.rpc("tursan_id_por_email", { p_email: email });
    let uid = idExistente as string | null;
    if (!uid) {
      if (senha.length < 8) return erro("A senha precisa ter pelo menos 8 caracteres.");
      const { data, error } = await adm.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
      if (error) return erro("Não foi possível criar a conta: " + error.message);
      uid = data.user.id;
    }
    const { error } = await adm.from("tursan_perfis").insert({ user_id: uid, nome, email, garagem: null, papel: "admin", conta_criada_aqui: !idExistente });
    if (error) return erro("Não foi possível salvar o perfil: " + error.message);
    return resp({ ok: true, contaExistente: !!idExistente });
  }

  // ---------- código de uso único: a própria pessoa cria a senha nova ----------
  if (acao === "usar_codigo") {
    const codigo = normCod(String(b.codigo || ""));
    const invalido = () => erro("Código inválido ou vencido. Peça um código novo para a diretoria.");
    if (!emailOk || codigo.length !== 10) return invalido();
    if (senha.length < 8) return erro("A nova senha precisa ter pelo menos 8 caracteres.");
    const { data: uid } = await adm.rpc("tursan_id_por_email", { p_email: email });
    if (!uid) return invalido();
    const { data: perfil } = await adm.from("tursan_perfis").select("user_id").eq("user_id", uid).maybeSingle();
    if (!perfil) return invalido();
    const { data: cod } = await adm.from("tursan_codigos_senha").select("id,hash,tentativas")
      .eq("user_id", uid).is("usado_em", null).gt("expira_em", new Date().toISOString()).lt("tentativas", 5)
      .order("criado_em", { ascending: false }).limit(1).maybeSingle();
    if (!cod) return invalido();
    if (cod.hash !== await hashCod(codigo)) {
      await adm.from("tursan_codigos_senha").update({ tentativas: cod.tentativas + 1 }).eq("id", cod.id);
      return invalido();
    }
    const { error } = await adm.auth.admin.updateUserById(uid as string, { password: senha });
    if (error) return erro("Não foi possível criar a senha: " + error.message);
    await adm.from("tursan_codigos_senha").update({ usado_em: new Date().toISOString() }).eq("id", cod.id);
    return resp({ ok: true });
  }

  // ---------- daqui para baixo, só a diretoria ----------
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return erro("Entre no painel primeiro.", 401);
  const { data: u, error: eu } = await adm.auth.getUser(token);
  if (eu || !u?.user) return erro("Sessão expirada. Entre de novo.", 401);
  const { data: eu2 } = await adm.from("tursan_perfis").select("papel").eq("user_id", u.user.id).maybeSingle();
  if (eu2?.papel !== "admin") return erro("Só a diretoria pode fazer isso.", 403);

  if (acao === "listar") {
    const { data, error } = await adm.from("tursan_perfis").select("user_id,nome,email,garagem,papel,criado_em,ultimo_acesso,conta_criada_aqui").order("papel").order("garagem").order("nome");
    if (error) return erro(error.message);
    return resp({ ok: true, perfis: data });
  }

  if (acao === "criar") {
    const papel = b.papel === "admin" ? "admin" : "gerente";
    const garagem = papel === "admin" ? null : String(b.garagem || "");
    if (!nome || !emailOk) return erro("Confira o nome e o e-mail.");
    if (papel === "gerente" && !GARAGENS.includes(garagem!)) return erro("Escolha a garagem.");
    const { data: idExistente } = await adm.rpc("tursan_id_por_email", { p_email: email });
    let uid = idExistente as string | null;
    if (uid) {
      const { data: ja } = await adm.from("tursan_perfis").select("user_id").eq("user_id", uid).maybeSingle();
      if (ja) return erro("Esse e-mail já está cadastrado no painel.");
    } else {
      if (senha.length < 8) return erro("A senha inicial precisa ter pelo menos 8 caracteres.");
      const { data, error } = await adm.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome } });
      if (error) return erro("Não foi possível criar a conta: " + error.message);
      uid = data.user.id;
    }
    const { error } = await adm.from("tursan_perfis").insert({ user_id: uid, nome, email, garagem, papel, conta_criada_aqui: !idExistente });
    if (error) return erro("Não foi possível salvar o perfil: " + error.message);
    return resp({ ok: true, contaExistente: !!idExistente });
  }

  const alvo = String(b.user_id || "");
  if (!alvo) return erro("Pessoa não informada.");
  const { data: perfilAlvo } = await adm.from("tursan_perfis").select("user_id,papel,conta_criada_aqui").eq("user_id", alvo).maybeSingle();
  if (!perfilAlvo) return erro("Pessoa não encontrada no painel.", 404);

  if (acao === "senha") {
    if (!perfilAlvo.conta_criada_aqui) return erro("Essa conta já existia em outro sistema; a pessoa troca a senha por lá.");
    if (senha.length < 8) return erro("A nova senha precisa ter pelo menos 8 caracteres.");
    const { error } = await adm.auth.admin.updateUserById(alvo, { password: senha });
    if (error) return erro("Não foi possível trocar a senha: " + error.message);
    return resp({ ok: true });
  }

  if (acao === "gerar_codigo") {
    const codigo = novoCodigo();
    await adm.from("tursan_codigos_senha").update({ usado_em: new Date().toISOString() }).eq("user_id", alvo).is("usado_em", null);
    const expira = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const { error } = await adm.from("tursan_codigos_senha").insert({ user_id: alvo, hash: await hashCod(codigo), expira_em: expira, criado_por: u.user.id });
    if (error) return erro("Não foi possível gerar o código: " + error.message);
    return resp({ ok: true, codigo, expira_em: expira, outroSistema: !perfilAlvo.conta_criada_aqui });
  }

  if (acao === "garagem") {
    const garagem = String(b.garagem || "");
    if (perfilAlvo.papel !== "gerente" || !GARAGENS.includes(garagem)) return erro("Garagem inválida.");
    const { error } = await adm.from("tursan_perfis").update({ garagem }).eq("user_id", alvo);
    if (error) return erro(error.message);
    return resp({ ok: true });
  }

  if (acao === "remover") {
    if (alvo === u.user.id) return erro("Você não pode tirar o seu próprio acesso.");
    // tira só o acesso ao painel da Tursan; a conta continua existindo (pode ser usada em outro sistema)
    const { error } = await adm.from("tursan_perfis").delete().eq("user_id", alvo);
    if (error) return erro(error.message);
    return resp({ ok: true });
  }

  return erro("Ação desconhecida.");
});
