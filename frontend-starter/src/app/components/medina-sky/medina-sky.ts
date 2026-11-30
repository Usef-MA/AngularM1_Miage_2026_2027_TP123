import { Component, computed, input } from '@angular/core';
import { skyFor, starField } from '../../shared/utils/sky';

/** Fenêtres allumées le soir et la nuit (x, y dans le dessin de la ville). */
const WINDOWS: [number, number][] = [
  [22, 116], [104, 110], [166, 122], [272, 118], [306, 122], [476, 112], [560, 118], [618, 114],
  [744, 112], [800, 120], [904, 76], [912, 100], [984, 118], [1050, 112], [1154, 116],
];

/** Palmes : angles autour du haut du tronc. */
const FRONDS = [-165, -130, -95, -55, -20, 15];

/**
 * Le ciel de la médina (Accueil) : un dégradé qui suit l'heure, le soleil ou
 * la lune, des étoiles la nuit, et la silhouette de Marrakech en bas
 * (Koutoubia, coupoles, palmiers), avec des fenêtres qui s'allument le soir.
 * Le contenu (salutation, instru du moment) est projeté par-dessus.
 */
@Component({
  selector: 'app-medina-sky',
  template: `
    <div class="sky" aria-hidden="true">
      @if (sky().phase === 'nuit') {
        @for (s of stars; track $index) {
          <span class="star" [style.left.%]="s.x" [style.top.%]="s.y" [style.width.px]="s.size" [style.height.px]="s.size" [style.animation-delay.s]="s.delay"></span>
        }
      }
      <span class="body" [class.moon]="sky().body.kind === 'lune'" [style.left.%]="sky().body.x" [style.top.%]="sky().body.y"></span>
      <svg class="city" viewBox="0 0 1200 140" preserveAspectRatio="xMaxYMax slice">
        <!-- Ville du fond, plus pâle. -->
        <g class="far" [attr.fill]="sky().city">
          <rect x="30" y="88" width="70" height="52" /><rect x="120" y="80" width="60" height="60" /><rect x="200" y="94" width="80" height="46" />
          <rect x="300" y="84" width="60" height="56" /><rect x="420" y="78" width="50" height="62" /><rect x="520" y="90" width="90" height="50" />
          <rect x="604" y="56" width="16" height="84" /><rect x="601" y="52" width="22" height="5" /><rect x="640" y="82" width="70" height="58" />
          <rect x="740" y="90" width="60" height="50" /><rect x="980" y="86" width="80" height="54" /><rect x="1080" y="80" width="70" height="60" />
        </g>
        <!-- Ville de devant. -->
        <g [attr.fill]="sky().city">
          <rect x="0" y="100" width="80" height="40" /><rect x="80" y="92" width="60" height="48" /><rect x="140" y="108" width="70" height="32" />
          <rect x="210" y="86" width="46" height="54" /><rect x="256" y="104" width="90" height="36" /><rect x="346" y="96" width="50" height="44" />
          <rect x="396" y="110" width="60" height="30" /><rect x="456" y="90" width="84" height="50" /><rect x="540" y="104" width="56" height="36" />
          <rect x="596" y="98" width="70" height="42" /><rect x="666" y="112" width="60" height="28" /><rect x="726" y="94" width="58" height="46" />
          <rect x="784" y="106" width="64" height="34" /><rect x="848" y="100" width="40" height="40" /><rect x="932" y="110" width="28" height="30" />
          <rect x="960" y="104" width="70" height="36" /><rect x="1030" y="92" width="60" height="48" /><rect x="1090" y="108" width="50" height="32" />
          <rect x="1140" y="98" width="60" height="42" />
          <!-- Coupoles. -->
          <path d="M474 90a24 24 0 0 1 48 0z" /><rect x="497" y="58" width="2" height="9" />
          <path d="M1042 92a18 18 0 0 1 36 0z" /><rect x="1059" y="68" width="2" height="7" />
          <!-- La Koutoubia : tour, terrasse, lanternon, coupole et boules dorées. -->
          <rect x="888" y="40" width="44" height="100" /><rect x="884" y="36" width="52" height="6" />
          <rect x="898" y="20" width="24" height="17" /><path d="M902 20a8 8 0 0 1 16 0z" /><rect x="909" y="4" width="2" height="9" />
          <!-- Palmiers. -->
          @for (palm of palms; track palm.x) {
            <path [attr.d]="'M' + palm.x + ' 140q-4 -30 ' + palm.lean + ' -' + palm.height" fill="none" [attr.stroke]="sky().city" stroke-width="4" stroke-linecap="round" />
            @for (angle of fronds; track angle) {
              <ellipse [attr.cx]="palm.x + palm.lean" [attr.cy]="140 - palm.height" rx="15" ry="3.4" [attr.transform]="'rotate(' + angle + ' ' + (palm.x + palm.lean) + ' ' + (140 - palm.height) + ') translate(13 0)'" />
            }
          }
        </g>
        <!-- Fenêtres en arc de la Koutoubia, et fenêtres allumées le soir. -->
        <g [attr.fill]="lit() ? '#F2B441' : sky().horizon" [attr.opacity]="lit() ? 0.95 : 0.35">
          <path d="M904 70v-8a6 6 0 0 1 12 0v8z" /><path d="M904 96v-8a6 6 0 0 1 12 0v8z" />
          @if (lit()) {
            @for (w of windows; track $index) {
              <rect [attr.x]="w[0]" [attr.y]="w[1]" width="4" height="6" rx="1" />
            }
          }
        </g>
      </svg>
    </div>
    <div class="content" [class.dark-ink]="sky().ink === 'dark'"><ng-content /></div>
  `,
  styles: `
    :host { position: relative; display: block; overflow: hidden; border-radius: 22px; isolation: isolate; }
    .sky {
      position: absolute; inset: 0; z-index: -1;
      background: linear-gradient(to bottom, var(--sky-top), var(--sky-middle) 55%, var(--sky-horizon));
    }
    .star { position: absolute; background: #fff; border-radius: 50%; opacity: 0.8; animation: twinkle 3.2s ease-in-out infinite alternate; }
    .body {
      position: absolute; width: 54px; height: 54px; margin: -27px 0 0 -27px; border-radius: 50%;
      background: radial-gradient(circle, #FFF6D8 0 40%, #F7C873 60%, transparent 72%);
      box-shadow: 0 0 60px 18px color-mix(in srgb, #F7C873 45%, transparent);
    }
    .body.moon {
      width: 36px; height: 36px; margin: -18px 0 0 -18px; background: transparent;
      box-shadow: inset -9px 4px 0 0 #F3E9CF, 0 0 40px 6px #F3E9CF22;
    }
    .city { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: var(--city-h, 118px); }
    .far { opacity: 0.45; }
    /* Pas de fin liseré entre deux maisons voisines. */
    .city rect { shape-rendering: crispEdges; }
    .content { position: relative; }
    @keyframes twinkle { from { opacity: 0.25; } to { opacity: 0.95; } }
    @media (prefers-reduced-motion: reduce) { .star { animation: none; } }
    @media (max-width: 820px) { :host { border-radius: 18px; } .city { height: var(--city-h, 92px); } }
  `,
  host: {
    '[style.--sky-top]': 'sky().top',
    '[style.--sky-middle]': 'sky().middle',
    '[style.--sky-horizon]': 'sky().horizon',
    '[attr.data-phase]': 'sky().phase',
  },
})
export class MedinaSkyComponent {
  /** Heure (0 à 23) dont on dessine le ciel. */
  readonly hour = input.required<number>();
  readonly sky = computed(() => skyFor(this.hour()));
  /** Fenêtres allumées au coucher et la nuit. */
  readonly lit = computed(() => this.sky().phase === 'nuit' || this.sky().phase === 'coucher');
  readonly stars = starField(46);
  readonly windows = WINDOWS;
  readonly fronds = FRONDS;
  readonly palms = [
    { x: 372, lean: 8, height: 66 },
    { x: 824, lean: -6, height: 58 },
    { x: 1180, lean: 6, height: 50 },
  ];
}
