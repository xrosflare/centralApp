/**
 * Sai do React para um endereço que o servidor responde. Usa `replace`: o botão
 * Voltar não cai de novo na tela que só estava de passagem.
 */
export function leaveFor(path: string) {
  window.location.replace(path)
}
