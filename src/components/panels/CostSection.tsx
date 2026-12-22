import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useMoneyFormat, useNumberFormat } from '../../i18n/format';
import { COST_LIMITS, orderingPaysFrom, printCost, type CostParams, type PrintJob } from '../../lib/cost';
import { isLikeOriginal, offerFor, orderCost, SHOP } from '../../lib/shop';
import type { BinParams } from '../../lib/parts/bin';
import { Facts } from '../Facts';
import { Chips } from '../fields/Chips';
import { NumberField } from '../fields/NumberField';
import { Section } from '../fields/Section';

interface CostSectionProps {
  cost: CostParams;
  onChange: (cost: CostParams) => void;
  /** The work for a number of pieces; null while the part is being built. */
  jobFor: ((quantity: number) => PrintJob) | null;
  /** Fixed for a drawer, which knows how many tiles it needs. */
  fixedQuantity?: boolean;
  /** Set for bins, which can also be bought. */
  bin?: BinParams;
}

/** What printing costs in material, power and time, and for bins what Auer charges instead. */
export function CostSection({ cost, onChange, jobFor, fixedQuantity, bin }: CostSectionProps) {
  const { t, i18n } = useTranslation();
  const fmt = useNumberFormat();
  const money = useMoneyFormat();
  const set = (patch: Partial<CostParams>) => onChange({ ...cost, ...patch });
  const field = (key: keyof CostParams, hint?: string) => (
    <NumberField
      label={t(`cost.${key}`)}
      hint={hint}
      value={cost[key]}
      onChange={(value) => set({ [key]: value })}
      count={key === 'quantity'}
      min={COST_LIMITS[key].min}
      max={COST_LIMITS[key].max}
    />
  );
  const grouped = (value: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }).format(value);
  const weight = (grams: number) => (grams < 1000 ? `${fmt(grams, 0)} g` : `${fmt(grams / 1000, 1)} kg`);
  const duration = (minutes: number) => {
    const whole = Math.max(1, Math.round(minutes));
    // Nobody pictures 5000 hours.
    if (whole >= 72 * 60) return t('cost.days', { days: grouped(whole / 1440), hours: grouped(whole / 60) });
    return whole < 60 ? t('cost.minutes', { minutes: whole }) : t('cost.hours', { hours: Math.floor(whole / 60), minutes: whole % 60 });
  };

  const offer = bin && offerFor(bin);
  const quantity = fixedQuantity ? 1 : cost.quantity;
  const job = jobFor?.(quantity);
  const print = job && printCost(job, cost);

  return (
    <Section title={t('cost.title')} hint={t('cost.hint')}>
      <div className="grid grid-cols-2 items-end gap-4">
        {!fixedQuantity && field('quantity')}
        {field('filament')}
      </div>
      {offer && (
        <Chips
          label={t('cost.quantity')}
          value={quantity}
          onPick={(value) => set({ quantity: value })}
          chips={[
            ...[10, 100, 1000].map((value) => ({ value, label: grouped(value) })),
            { value: offer.pallet.pieces, label: t('shop.pallet', { pieces: grouped(offer.pallet.pieces) }) },
          ]}
        />
      )}
      {job && print && (
        <Facts
          rows={[
            { label: t('cost.rowFilament', { weight: weight(job.grams) }), value: money(print.filament) },
            { label: t('cost.rowElectricity', { kwh: fmt(print.kwh, 2) }), value: money(print.electricity) },
            ...(cost.wear > 0 ? [{ label: t('cost.rowWear'), value: money(print.wear) }] : []),
            { label: t('cost.rowTotal'), value: money(print.total) },
            ...(quantity > 1 ? [{ label: t('cost.rowEach'), value: money(print.total / quantity) }] : []),
            { label: t('cost.rowTime', { count: job.prints }), value: duration(print.minutes) },
          ]}
        />
      )}
      {bin && jobFor && print && <ShopComparison bin={bin} cost={cost} jobFor={jobFor} print={print} duration={duration} />}
      <details>
        <summary className="min-h-[44px] py-2 text-base font-medium">{t('cost.assumptions')}</summary>
        <div className="mt-2 grid grid-cols-2 items-end gap-4">
          {field('electricity')}
          {field('watts')}
          {field('speed')}
          {field('wear')}
          {bin && field('surcharge')}
        </div>
        <p className="m-0 mt-3 text-sm text-muted">{t('cost.assumptionsHint')}</p>
        {bin && <p className="m-0 mt-2 text-sm text-muted">{t('cost.surchargeHint')}</p>}
      </details>
    </Section>
  );
}

interface ShopComparisonProps {
  bin: BinParams;
  cost: CostParams;
  jobFor: (quantity: number) => PrintJob;
  print: { total: number; minutes: number };
  duration: (minutes: number) => string;
}

function ShopComparison({ bin, cost, jobFor, print, duration }: ShopComparisonProps) {
  const { t, i18n } = useTranslation();
  const money = useMoneyFormat();
  const offer = offerFor(bin);
  const paysFrom = useMemo(
    () => (offer ? orderingPaysFrom((n) => printCost(jobFor(n), cost).total, (n) => orderCost(offer, n, cost.surcharge).total) : null),
    [offer, jobFor, cost],
  );

  const heading = <h3 className="m-0 font-display text-lg font-semibold">{t('shop.title')}</h3>;
  if (!offer) {
    return (
      <div className="flex flex-col gap-2">
        {heading}
        <p className="m-0 text-base">{t('shop.notSold')}</p>
      </div>
    );
  }
  const { quantity } = cost;
  const order = orderCost(offer, quantity, cost.surcharge);
  const difference = Math.abs(order.total - print.total);
  const orderWins = order.total < print.total;
  const time = duration(print.minutes);
  return (
    <div className="flex flex-col gap-2">
      {heading}
      <Facts
        rows={[
          { label: t('shop.goods', { quantity, article: offer.article, price: money(order.unit) }), value: money(order.goods) },
          { label: t('shop.shipping'), value: order.shipping ? money(order.shipping) : t('shop.free') },
          { label: t('cost.rowTotal'), value: money(order.total) },
        ]}
      />
      <p className="m-0 text-base font-medium" aria-live="polite">
        {t(orderWins ? 'shop.orderWins' : 'shop.printWins', { amount: money(difference), time })}
      </p>
      <p className="m-0 text-sm text-muted">
        {paysFrom === null ? t('shop.printAlways') : paysFrom === 1 ? t('shop.orderAlways') : t('shop.orderFrom', { quantity: paysFrom })}
        {!orderWins && ` ${t('shop.perHour', { amount: money(difference / (print.minutes / 60)) })}`}
      </p>
      {!isLikeOriginal(bin) && <p className="m-0 text-sm text-muted">{t('shop.differs')}</p>}
      <p className="m-0 text-sm text-muted">
        {t('shop.source', { date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(new Date(SHOP.checked)), free: money(SHOP.freeShippingFrom) })}{' '}
        <a className="underline" href={SHOP.url} target="_blank" rel="noreferrer">{t('shop.link')}</a>
      </p>
    </div>
  );
}
