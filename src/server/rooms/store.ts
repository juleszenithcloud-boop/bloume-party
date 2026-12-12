import type { Room } from "./types";

/**
 * Seul point d'accès aux salons. Pour ajouter une base de données, écrire une autre
 * implémentation (les méthodes deviendront alors asynchrones).
 */
export interface RoomStore {
  get(code: string): Room | undefined;
  set(room: Room): void;
  delete(code: string): void;
  all(): Room[];
}

export class MemoryRoomStore implements RoomStore {
  private rooms = new Map<string, Room>();
  get(code: string) {
    return this.rooms.get(code);
  }
  set(room: Room) {
    this.rooms.set(room.code, room);
  }
  delete(code: string) {
    this.rooms.delete(code);
  }
  all() {
    return [...this.rooms.values()];
  }
}
