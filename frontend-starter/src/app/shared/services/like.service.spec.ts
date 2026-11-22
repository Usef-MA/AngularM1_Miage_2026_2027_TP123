import { TestBed } from '@angular/core/testing';
import { LIKES_STORAGE_KEY, LikeService } from './like.service';

describe('LikeService (J’aime)', () => {
  beforeEach(() => localStorage.clear());

  it('aime, n’aime plus, et mémorise dans localStorage', () => {
    const likes = TestBed.inject(LikeService);
    expect(likes.isLiked('t1')).toBe(false);
    expect(likes.toggle('t1')).toBe(true);
    expect(likes.isLiked('t1')).toBe(true);
    expect(JSON.parse(localStorage.getItem(LIKES_STORAGE_KEY)!)).toEqual(['t1']);
    expect(likes.toggle('t1')).toBe(false);
    expect(likes.isLiked('t1')).toBe(false);
  });

  it('relit les pistes aimées, et ignore une valeur abîmée', () => {
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(['a', 3, 'b']));
    expect([...TestBed.inject(LikeService).liked()]).toEqual(['a', 'b']);
  });

  it('valeur illisible : aucune piste aimée, sans erreur', () => {
    localStorage.setItem(LIKES_STORAGE_KEY, '{pas du json');
    expect(TestBed.inject(LikeService).liked().size).toBe(0);
  });
});
