import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { PlaybackService } from '../../shared/services/playback.service';
import { TrackGridComponent } from './track-grid';

describe('TrackGridComponent (grille de la Bibliothèque)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  it('une case par piste, avec sous-titre et étoile ; clic sur la pochette = lecture', () => {
    const play = vi.spyOn(TestBed.inject(PlaybackService), 'play').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(TrackGridComponent);
    fixture.componentRef.setInput('items', [
      { track: { id: 't1', title: 'Taliouine', createdAt: '', originalName: '', mimeType: '', size: 1, bpm: 82, ownerId: 'o' }, subtitle: 'Sanaa · 82 BPM' },
      { track: { id: 't2', title: 'Krakeb 140', createdAt: '', originalName: '', mimeType: '', size: 1 }, subtitle: 'Karim' },
    ]);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelectorAll('li').length).toBe(2);
    expect(el.querySelector('.tile-meta')!.textContent).toContain('Sanaa · 82 BPM');
    expect(el.querySelectorAll('app-like-button').length).toBe(2);
    el.querySelector<HTMLButtonElement>('.cover')!.click();
    expect(play).toHaveBeenCalledWith({ id: 't1', title: 'Taliouine', bpm: 82, ownerId: 'o' });
  });
});
