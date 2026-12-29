import type { ElementType } from 'react';

interface PrintProps {
  cafe: boolean;
  ink: string;
  shade: string;
  ground: string;
  G: ElementType;
  Rect: ElementType;
  Path: ElementType;
  Ellipse: ElementType;
  Circle: ElementType;
}

/** A decorative print for profiles with no public image. It makes no claim about the person. */
export function Scenery({ cafe }: { cafe: boolean }) {
  return (
    <svg className="scenery" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <SceneryPrint cafe={cafe} ink="var(--print-ink)" ground="var(--print-ground)" shade="var(--print-shade)"
        G="g" Rect="rect" Path="path" Circle="circle" Ellipse="ellipse" />
    </svg>
  );
}

/** The two prints have identical geometry in SVG and react-native-svg. */
export function SceneryPrint({ cafe, ink, ground, shade, G, Rect, Path, Circle, Ellipse }: PrintProps) {
  return (
    <>
      <Rect width="400" height="300" fill={ground} />
      <G stroke={ink} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {cafe ? (
          <>
            <Path d="M0 226V0h400v226H342V107a114 114 0 0 0-228 0v119Z" fill={shade} stroke="none" />
            <Path d="M101 235V106a127 127 0 0 1 254 0v129M114 235V106a114 114 0 0 1 228 0v129M114 119h228m-114-124v124M121 68l107 51 107-51M150 23l78 96 78-96" />
            <Circle cx="284" cy="80" r="33" fill="#e8501a" stroke="none" />
            <Path d="M114 185q44-44 92-12t136-19v72H114Z" fill={shade} stroke="none" />
            <Path d="M115 193q58-41 116-13t111-14m-39 42v-81m0 0c-24 32-26 62 0 62 25 0 22-30 0-62Zm-36 85v-54q-24 42 0 42t0-42" />
            <Path d="M0 218h400v82H0Z" fill={ink} />
            <Ellipse cx="201" cy="241" rx="113" ry="19" fill={ground} />
            <Ellipse cx="201" cy="237" rx="101" ry="13" />
            <Path d="M267 176c47-21 53 45-9 39l4-11c44-4 39-32 4-16Z" fill="#e8501a" />
            <Path d="M121 171h153q-12 73-76 73-68 0-77-73Z" fill={ground} />
            <Path d="M128 194q22 37 71 39 44-1 65-39-15 51-66 51-51 0-70-51Z" stroke="none" fill="#e8501a" />
            <Ellipse cx="197.5" cy="171" rx="76.5" ry="13" fill={ground} />
            <Ellipse cx="197.5" cy="173" rx="68" ry="8" fill={ink} />
            <Path d="M189 152c21-32-32-29-2-68m20 67c-9-20 14-23 2-43" strokeWidth="3" />
            <Path d="M42 218h44l9-46H33Z" fill="#e8501a" />
            <Path d="M65 172q-8-57 1-84m-2 64Q28 142 27 110q28 2 37 42Zm1-33q33-14 30-44-29 9-30 44Z" fill={ink} />
          </>
        ) : (
          <>
            <Circle cx="141" cy="99" r="61" stroke="none" fill="#e8501a" />
            <Path d="M0 159 70 130l19 8 42-19 37 13 60-32 79 36 49-27 44 15v107H0Z" stroke="none" fill={shade} />
            <Path d="m0 176 58-26 42 17 87-27 42 19 77-28 32 16 62-15M25 97h79M33 85h34m92 17h46M202 54l8 4 9-6m-31-13 5 3 6-4" />
            <Path d="M225 216 249 96h15l24 120h-13l-18-96-19 96Z" fill={ground} />
            <Path d="M253 76 257 8l4 68M238 75h38l-6 23h-26Zm-6 7h50v7h-50Zm18 17 7 3 7-3M238 109h38" fill={ink} />
            <Path d="M0 235V170h38v-18h57v39h15v-25h68v15h32v-22h18v76m56 0v-61h29v-16h24v24h27v-41h36v94Z" fill={ground} />
            <Path d="M47 164h38m-38 9h38m-38 9h38m35 1v18m9-18v18m9-18v18m9-18v18m9-18v18m219-48h18m-18 11h18m-18 11h18" />
            <Path d="M0 211q55-13 100 0 57 17 97 5t88-4q50 11 115-8v96H0Z" fill={ink} />
            <Path d="M235 213c-212 36 141 56-63 87h199c-5-49-291-47-106-87Z" fill={ground} />
            <Path d="M0 285q120-50 172-35m133-9 95-10m-400 37 134-24" stroke={shade} />
            <Path d="M65 232v-91m0 0q-40 65 0 65 38 0 0-65Zm41 86v-62q-27 49 0 49t0-49Zm219-12V117q-45 87 0 87t0-87Z" fill={ink} />
            <Path d="M65 186v46m41-34v29m219-59v53" stroke={ground} />
          </>
        )}
      </G>
    </>
  );
}
