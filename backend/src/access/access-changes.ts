import { Injectable } from '@nestjs/common';

export interface AccessChange {
  /**
   * `client_id` de um sistema que vai deixar de ser integrado (ou ser
   * excluído): as sessões abertas nele acabam antes de o cadastro sumir.
   */
  closing?: string;
}

type Listener = (change: AccessChange) => Promise<void>;

/**
 * Ponte entre quem muda sessão, usuário ou acesso e quem avisa as aplicações
 * integradas. Os módulos de usuários, de sistemas e de login só dizem "mudou";
 * o `LogoutNotices` descobre quais sessões caíram e manda os avisos.
 */
@Injectable()
export class AccessChanges {
  private listener: Listener | null = null;

  listen(listener: Listener): void {
    this.listener = listener;
  }

  /** Chame depois de gravar a mudança (com `closing`, antes de apagar). */
  async changed(change: AccessChange = {}): Promise<void> {
    await this.listener?.(change);
  }
}
