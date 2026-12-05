'use client';

import PropTypes from 'prop-types';
import { useDebounce } from 'use-debounce';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import LoadingButton from '@mui/lab/LoadingButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import InputAdornment from '@mui/material/InputAdornment';
import CircularProgress from '@mui/material/CircularProgress';

import {
  agregarCompetidorUrl,
  getSugerenciasCompetidor,
  descartarSugerenciaCompetidor,
  restaurarSugerenciasCompetidor,
} from 'src/actions/precios';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

function normalizeUrlKey(urlString) {
  let clean = (urlString || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) {
    clean = `https://${clean}`;
  }
  return clean
    .toLowerCase()
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

function validateUrlFormat(urlString) {
  let toTest = (urlString || '').trim();
  if (!toTest) return false;
  if (!/^https?:\/\//i.test(toTest)) {
    toTest = `https://${toTest}`;
  }
  try {
    const parsed = new URL(toTest);
    return Boolean(parsed.hostname && parsed.hostname.includes('.'));
  } catch {
    return false;
  }
}

function getConfidenceMeta(confidence) {
  if (confidence === 'high') {
    return { label: 'Alta', color: 'success' };
  }
  if (confidence === 'medium') {
    return { label: 'Media', color: 'warning' };
  }
  return { label: 'Baja', color: 'default' };
}

export function PreciosCompetidorAddDialog({ open, onClose, product, onSuccess }) {
  const [urlsText, setUrlsText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [urlError, setUrlError] = useState('');

  // Estado de sugerencias desde sitemaps
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsMode, setSuggestionsMode] = useState('auto');
  const [totalIndexedUrls, setTotalIndexedUrls] = useState(null);
  const [indexedDomains, setIndexedDomains] = useState([]);
  const [dismissedCount, setDismissedCount] = useState(0);
  const [dismissingUrl, setDismissingUrl] = useState('');
  const [isRestoringDismissed, setIsRestoringDismissed] = useState(false);
  const [isLoadingSuggestions, setIsLoadingSuggestions] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState('');

  // Filtros de búsqueda sobre sugerencias
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery] = useDebounce(searchQuery, 350);
  const [selectedDomain, setSelectedDomain] = useState('');

  const inputRef = useRef(null);
  const suggestionsRequestIdRef = useRef(0);

  // Reiniciar estado al abrir el diálogo o cambiar de producto
  useEffect(() => {
    if (open) {
      setUrlsText('');
      setUrlError('');
      setSearchQuery('');
      setSelectedDomain('');
      setSuggestions([]);
      setSuggestionsError('');
      setSuggestionsMode('auto');
      setDismissedCount(0);
      setDismissingUrl('');

      // Autofocus asegurado al abrir el diálogo
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 100);

      return () => clearTimeout(timer);
    }
    return undefined;
  }, [open, product?.id]);

  // Consultar sugerencias al abrir o cambiar búsqueda manual / dominio
  const fetchSuggestions = useCallback(async () => {
    if (!open || !product?.id) return;

    const currentReqId = suggestionsRequestIdRef.current + 1;
    suggestionsRequestIdRef.current = currentReqId;
    setIsLoadingSuggestions(true);
    setSuggestionsError('');

    try {
      const res = await getSugerenciasCompetidor(product.id, {
        q: debouncedSearchQuery,
        domain: selectedDomain,
        limit: 15,
      });

      if (currentReqId !== suggestionsRequestIdRef.current) return;

      if (res?.success) {
        setSuggestions(res.suggestions || []);
        setSuggestionsMode(res.mode || 'auto');
        setTotalIndexedUrls(
          typeof res.total_indexed_urls === 'number' ? res.total_indexed_urls : 0
        );
        setIndexedDomains(Array.isArray(res.indexed_domains) ? res.indexed_domains : []);
        setDismissedCount(typeof res.dismissed_count === 'number' ? res.dismissed_count : 0);
      } else {
        setSuggestions([]);
        setSuggestionsError(res?.message || 'No se pudieron cargar las sugerencias.');
      }
    } catch (error) {
      if (currentReqId !== suggestionsRequestIdRef.current) return;
      console.error('Error cargando sugerencias de sitemaps:', error);
      setSuggestions([]);
      setSuggestionsError('Ocurrió un error al consultar sugerencias.');
    } finally {
      if (currentReqId === suggestionsRequestIdRef.current) {
        setIsLoadingSuggestions(false);
      }
    }
  }, [open, product?.id, debouncedSearchQuery, selectedDomain]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  // Parsear líneas del textarea en tiempo real
  const parsedLines = useMemo(() => {
    const rawLines = urlsText.split('\n');
    const seen = new Set();

    return rawLines
      .map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        const isValid = validateUrlFormat(trimmed);
        const normalized = normalizeUrlKey(trimmed);
        const isDuplicate = seen.has(normalized);
        seen.add(normalized);

        return {
          lineIndex: idx + 1,
          raw: trimmed,
          normalized,
          isValid,
          isDuplicate,
        };
      })
      .filter(Boolean);
  }, [urlsText]);

  const currentUrlKeys = useMemo(
    () => new Set(parsedLines.map((item) => item.normalized)),
    [parsedLines]
  );

  const validUrls = useMemo(
    () => parsedLines.filter((item) => item.isValid).map((item) => item.raw),
    [parsedLines]
  );

  const duplicateCount = useMemo(
    () => parsedLines.filter((item) => item.isDuplicate).length,
    [parsedLines]
  );

  const invalidCount = useMemo(
    () => parsedLines.filter((item) => !item.isValid).length,
    [parsedLines]
  );

  // Sugerencias recomendadas (confianza alta, dominio aún no cubierto, no usadas en otro producto ni agregadas aún)
  const recommendedToAdd = useMemo(
    () =>
      suggestions.filter(
        (item) =>
          item.confidence === 'high' &&
          !item.domain_already_registered &&
          !item.used_in_other_product &&
          !currentUrlKeys.has(normalizeUrlKey(item.url))
      ),
    [suggestions, currentUrlKeys]
  );

  const handleToggleSuggestionUrl = (suggestionUrl) => {
    const targetKey = normalizeUrlKey(suggestionUrl);
    if (!targetKey) return;

    setUrlsText((prev) => {
      const lines = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const exists = lines.some((l) => normalizeUrlKey(l) === targetKey);
      if (exists) {
        return lines.filter((l) => normalizeUrlKey(l) !== targetKey).join('\n');
      }
      return [...lines, suggestionUrl].join('\n');
    });

    if (urlError) setUrlError('');
  };

  const handleAddAllRecommended = () => {
    if (recommendedToAdd.length === 0) return;

    setUrlsText((prev) => {
      const existingLines = prev
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      const seen = new Set(existingLines.map((l) => normalizeUrlKey(l)));
      const toAppend = [];

      recommendedToAdd.forEach((item) => {
        const key = normalizeUrlKey(item.url);
        if (key && !seen.has(key)) {
          seen.add(key);
          toAppend.push(item.url);
        }
      });

      return [...existingLines, ...toAppend].join('\n');
    });

    if (urlError) setUrlError('');
  };

  const handleDismissSuggestion = async (item) => {
    if (!product?.id || !item?.url) return;

    setDismissingUrl(item.url);
    try {
      const res = await descartarSugerenciaCompetidor(product.id, item.url);
      if (res?.success) {
        const targetKey = normalizeUrlKey(item.url);
        setSuggestions((prev) => prev.filter((s) => normalizeUrlKey(s.url) !== targetKey));
        setDismissedCount((prev) => prev + 1);
        toast.success('Sugerencia descartada para este producto');
      } else {
        toast.error(res?.message || 'No se pudo descartar la sugerencia');
      }
    } catch (error) {
      console.error('Error descartando sugerencia:', error);
      toast.error('Ocurrió un error al descartar la sugerencia');
    } finally {
      setDismissingUrl('');
    }
  };

  const handleRestoreDismissed = async () => {
    if (!product?.id || dismissedCount === 0) return;

    setIsRestoringDismissed(true);
    try {
      const res = await restaurarSugerenciasCompetidor(product.id);
      if (res?.success) {
        toast.success(res.message || 'Sugerencias restauradas');
        setDismissedCount(0);
        await fetchSuggestions();
      } else {
        toast.error(res?.message || 'No se pudieron restaurar las sugerencias');
      }
    } catch (error) {
      console.error('Error restaurando sugerencias descartadas:', error);
      toast.error('Ocurrió un error al restaurar las sugerencias');
    } finally {
      setIsRestoringDismissed(false);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      if (typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText)) {
        const text = await navigator.clipboard.readText();
        if (text) {
          setUrlsText((prev) => (prev ? `${prev.trim()}\n${text.trim()}` : text.trim()));
          if (urlError) setUrlError('');
        }
      }
    } catch {
      // Ignorar si el navegador bloquea el acceso al portapapeles
    }
  };

  const handleClear = () => {
    setUrlsText('');
    setUrlError('');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();

    if (parsedLines.length === 0) {
      setUrlError('Debes ingresar al menos una URL.');
      return;
    }

    const invalidItems = parsedLines.filter((item) => !item.isValid);
    if (invalidItems.length > 0) {
      const linesList = invalidItems.map((i) => `Línea ${i.lineIndex}`).join(', ');
      setUrlError(`Formato no válido en: ${linesList}. Asegúrate de ingresar URLs válidas.`);
      return;
    }

    setIsSubmitting(true);
    setUrlError('');

    try {
      // El backend se encarga siempre de verificar duplicados en la base de datos
      const res = await agregarCompetidorUrl(product.id, validUrls);

      if (res.success) {
        toast.success(res.message || 'URLs registradas con éxito');
        onSuccess?.();
        onClose();
      } else {
        setUrlError(res.message || 'Error al registrar las URLs');
        toast.error(res.message || 'Error al registrar las URLs');
      }
    } catch (error) {
      console.error('Error registrando URLs de competidor:', error);
      toast.error('Ocurrió un error inesperado');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!product) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      TransitionProps={{
        onEntered: () => {
          inputRef.current?.focus();
        },
      }}
    >
      <form onSubmit={handleSubmit}>
        <DialogTitle
          sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Iconify
              icon="solar:link-circle-bold-duotone"
              width={26}
              sx={{ color: 'primary.main' }}
            />
            <Typography variant="h6">Agregar URLs de Competencia</Typography>
          </Stack>
          <IconButton onClick={onClose} size="small" disabled={isSubmitting}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ py: 2.5 }}>
          <Stack spacing={2.5}>
            {/* Información del producto */}
            <Stack
              spacing={0.75}
              sx={{
                p: 2,
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
                border: (th) => `1px solid ${th.palette.divider}`,
              }}
            >
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {product.full_name || product.name || `${product.brand} ${product.model}`}
                </Typography>
                {product.brand && (
                  <Chip
                    label={product.brand}
                    size="small"
                    variant="outlined"
                    sx={{ fontWeight: 600, fontSize: '0.75rem' }}
                  />
                )}
              </Stack>

              <Stack
                direction="row"
                flexWrap="wrap"
                gap={2}
                sx={{ color: 'text.secondary', typography: 'caption' }}
              >
                {product.model && (
                  <span>
                    Modelo: <strong>{product.model}</strong>
                  </span>
                )}
                {product.mpn && (
                  <span>
                    MPN: <strong>{product.mpn}</strong>
                  </span>
                )}
                {typeof product.competitor_urls_count === 'number' && (
                  <span>
                    URLs registradas: <strong>{product.competitor_urls_count}</strong>
                  </span>
                )}
              </Stack>
            </Stack>

            {/* Input de URLs (Textarea) */}
            <Stack spacing={1}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  URLs de productos competidores
                </Typography>

                <Stack direction="row" spacing={0.5}>
                  {typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText) && (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={handlePasteClipboard}
                      disabled={isSubmitting}
                      startIcon={<Iconify icon="solar:clipboard-text-bold" width={15} />}
                      sx={{ typography: 'caption', px: 1, py: 0.25 }}
                    >
                      Pegar
                    </Button>
                  )}
                  {Boolean(urlsText) && (
                    <Button
                      size="small"
                      color="inherit"
                      onClick={handleClear}
                      disabled={isSubmitting}
                      startIcon={<Iconify icon="solar:trash-bin-trash-bold" width={15} />}
                      sx={{ typography: 'caption', px: 1, py: 0.25 }}
                    >
                      Limpiar
                    </Button>
                  )}
                </Stack>
              </Stack>

              <TextField
                inputRef={inputRef}
                autoFocus
                fullWidth
                multiline
                minRows={3}
                maxRows={7}
                placeholder={`https://tienda-competidor1.com/producto/123\nhttps://tienda-competidor2.com/item/456\nhttps://mercadolibre.com.mx/MLA-789`}
                value={urlsText}
                onChange={(e) => {
                  setUrlsText(e.target.value);
                  if (urlError) setUrlError('');
                }}
                error={Boolean(urlError)}
                helperText={
                  urlError ||
                  'Pega o escribe una URL por línea, o agrégalas desde las sugerencias abajo.'
                }
                disabled={isSubmitting}
                inputProps={{
                  style: {
                    fontFamily: 'monospace',
                    fontSize: '0.85rem',
                    lineHeight: 1.6,
                  },
                }}
              />

              {/* Resumen en tiempo real de URLs detectadas */}
              {parsedLines.length > 0 && (
                <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ pt: 0.5 }}>
                  <Chip
                    size="small"
                    color={invalidCount > 0 ? 'default' : 'primary'}
                    variant={invalidCount > 0 ? 'outlined' : 'soft'}
                    icon={<Iconify icon="solar:link-bold" width={16} />}
                    label={`${validUrls.length} ${validUrls.length === 1 ? 'URL detectada' : 'URLs detectadas'}`}
                  />

                  {duplicateCount > 0 && (
                    <Chip
                      size="small"
                      color="warning"
                      variant="soft"
                      icon={<Iconify icon="solar:danger-triangle-bold" width={16} />}
                      label={`${duplicateCount} duplicada(s) en el texto`}
                    />
                  )}

                  {invalidCount > 0 && (
                    <Chip
                      size="small"
                      color="error"
                      variant="soft"
                      icon={<Iconify icon="solar:danger-triangle-bold" width={16} />}
                      label={`${invalidCount} con formato inválido`}
                    />
                  )}
                </Stack>
              )}
            </Stack>

            <Divider />

            {/* Panel de sugerencias desde sitemaps */}
            <Stack spacing={1.5}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                justifyContent="space-between"
                spacing={1}
              >
                <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                  <Iconify
                    icon="solar:magic-stick-3-bold-duotone"
                    width={20}
                    sx={{ color: 'primary.main' }}
                  />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Sugerencias desde sitemaps
                  </Typography>

                  {!isLoadingSuggestions && totalIndexedUrls > 0 && (
                    <Chip
                      size="small"
                      variant="soft"
                      color={suggestions.length > 0 ? 'primary' : 'default'}
                      label={`${suggestions.length} ${suggestions.length === 1 ? 'resultado' : 'resultados'}`}
                    />
                  )}

                  {suggestionsMode === 'manual' && (
                    <Chip size="small" variant="outlined" label="Búsqueda manual" />
                  )}

                  {typeof totalIndexedUrls === 'number' && totalIndexedUrls > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      ({totalIndexedUrls.toLocaleString()} URLs en {indexedDomains.length}{' '}
                      {indexedDomains.length === 1 ? 'sitio' : 'sitios'})
                    </Typography>
                  )}
                </Stack>

                <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                  {dismissedCount > 0 && (
                    <Button
                      size="small"
                      color="inherit"
                      disabled={isSubmitting || isRestoringDismissed}
                      onClick={handleRestoreDismissed}
                      startIcon={<Iconify icon="solar:restart-bold" width={14} />}
                      sx={{ whiteSpace: 'nowrap', typography: 'caption', color: 'text.secondary' }}
                    >
                      Restaurar descartadas ({dismissedCount})
                    </Button>
                  )}

                  {recommendedToAdd.length > 0 && (
                    <Button
                      size="small"
                      variant="outlined"
                      color="success"
                      disabled={isSubmitting}
                      onClick={handleAddAllRecommended}
                      startIcon={<Iconify icon="mingcute:add-line" width={15} />}
                      sx={{ whiteSpace: 'nowrap', typography: 'caption', fontWeight: 600 }}
                    >
                      Agregar recomendadas ({recommendedToAdd.length})
                    </Button>
                  )}
                </Stack>
              </Stack>

              {/* Buscador manual y filtro de dominio */}
              {totalIndexedUrls !== 0 && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="Buscar manualmente en sitemaps (marca, modelo o tipo)..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                      }
                    }}
                    disabled={isSubmitting}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify
                            icon="eva:search-fill"
                            width={18}
                            sx={{ color: 'text.disabled' }}
                          />
                        </InputAdornment>
                      ),
                      endAdornment: searchQuery ? (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            onClick={() => setSearchQuery('')}
                            edge="end"
                            aria-label="Limpiar búsqueda"
                          >
                            <Iconify icon="mingcute:close-line" width={16} />
                          </IconButton>
                        </InputAdornment>
                      ) : null,
                    }}
                  />

                  {indexedDomains.length > 1 && (
                    <TextField
                      select
                      size="small"
                      value={selectedDomain}
                      onChange={(e) => setSelectedDomain(e.target.value)}
                      disabled={isSubmitting}
                      sx={{ minWidth: { xs: '100%', sm: 195 } }}
                      SelectProps={{ displayEmpty: true }}
                    >
                      <MenuItem value="">Todos los dominios</MenuItem>
                      {indexedDomains.map((dom) => (
                        <MenuItem key={dom} value={dom}>
                          {dom}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                </Stack>
              )}

              {/* Contenido del panel de sugerencias */}
              {isLoadingSuggestions && (
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="center"
                  spacing={1.5}
                  sx={{
                    py: 3,
                    borderRadius: 1.5,
                    border: (th) => `1px dashed ${th.palette.divider}`,
                    bgcolor: 'background.neutral',
                  }}
                >
                  <CircularProgress size={18} />
                  <Typography variant="body2" color="text.secondary">
                    Buscando coincidencias en sitemaps...
                  </Typography>
                </Stack>
              )}

              {!isLoadingSuggestions && suggestionsError && (
                <Alert severity="warning" variant="outlined">
                  {suggestionsError}
                </Alert>
              )}

              {!isLoadingSuggestions && !suggestionsError && totalIndexedUrls === 0 && (
                <Alert severity="info" variant="outlined">
                  Aún no hay sitemaps de competidores indexados. Puedes seguir pegando URLs
                  manualmente arriba.
                </Alert>
              )}

              {!isLoadingSuggestions &&
                !suggestionsError &&
                totalIndexedUrls > 0 &&
                suggestions.length === 0 && (
                  <Box
                    sx={{
                      py: 2.5,
                      px: 2,
                      textAlign: 'center',
                      borderRadius: 1.5,
                      border: (th) => `1px dashed ${th.palette.divider}`,
                      bgcolor: 'background.neutral',
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {suggestionsMode === 'manual'
                        ? 'No se encontraron URLs que coincidan con esa búsqueda.'
                        : 'No se encontraron sugerencias automáticas para este producto. Prueba buscar manualmente arriba o pega las URLs directamente.'}
                    </Typography>
                  </Box>
                )}

              {!isLoadingSuggestions && !suggestionsError && suggestions.length > 0 && (
                <Stack
                  spacing={1}
                  sx={{
                    maxHeight: 270,
                    overflowY: 'auto',
                    pr: 0.5,
                  }}
                >
                  {suggestions.map((item) => {
                    const isAdded = currentUrlKeys.has(normalizeUrlKey(item.url));
                    const confMeta = getConfidenceMeta(item.confidence);
                    const hasAccessoryFlag = (item.match_reasons || []).includes(
                      'Posible accesorio'
                    );

                    return (
                      <Stack
                        key={item.id || item.url}
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ xs: 'stretch', sm: 'center' }}
                        justifyContent="space-between"
                        spacing={1.25}
                        sx={{
                          p: 1.25,
                          borderRadius: 1.25,
                          border: (th) =>
                            `1px solid ${isAdded ? th.palette.success.main : th.palette.divider}`,
                          bgcolor: isAdded ? 'action.selected' : 'background.paper',
                          transition: 'border-color 0.15s ease, background-color 0.15s ease',
                        }}
                      >
                        <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                          {/* Fila superior: dominio, confianza y banderas */}
                          <Stack
                            direction="row"
                            alignItems="center"
                            spacing={0.75}
                            flexWrap="wrap"
                            useFlexGap
                          >
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 700, color: 'text.primary' }}
                            >
                              {item.domain}
                            </Typography>

                            <Chip
                              size="small"
                              variant="soft"
                              color={confMeta.color}
                              label={`${confMeta.label} · ${item.score}%`}
                              sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600 }}
                            />

                            {item.domain_already_registered && (
                              <Tooltip
                                title="Este producto ya tiene una URL registrada en este dominio"
                                placement="top"
                              >
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label="Dominio cubierto"
                                  sx={{ height: 20, fontSize: '0.68rem' }}
                                />
                              </Tooltip>
                            )}

                            {item.used_in_other_product && (
                              <Tooltip
                                title={`Esta URL ya está asignada a: ${item.other_product_label || 'otro producto'}`}
                                placement="top"
                              >
                                <Chip
                                  size="small"
                                  variant="soft"
                                  color="warning"
                                  icon={<Iconify icon="solar:danger-triangle-bold" width={13} />}
                                  label="En otro producto"
                                  sx={{ height: 20, fontSize: '0.68rem' }}
                                />
                              </Tooltip>
                            )}

                            {hasAccessoryFlag && (
                              <Chip
                                size="small"
                                variant="outlined"
                                color="warning"
                                label="Posible accesorio"
                                sx={{ height: 20, fontSize: '0.68rem' }}
                              />
                            )}

                            {item.is_dismissed && (
                              <Chip
                                size="small"
                                variant="outlined"
                                label="Descartada"
                                sx={{ height: 20, fontSize: '0.68rem' }}
                              />
                            )}
                          </Stack>

                          {/* Título del sitemap si existe */}
                          {item.title && (
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 600, color: 'text.primary' }}
                              noWrap
                            >
                              {item.title}
                            </Typography>
                          )}

                          {/* URL clickable para verificar en nueva pestaña */}
                          <Tooltip title={item.url} placement="bottom-start">
                            <Link
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              variant="caption"
                              sx={{
                                fontFamily: 'monospace',
                                fontSize: '0.76rem',
                                color: 'primary.main',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 0.4,
                                maxWidth: '100%',
                              }}
                            >
                              <Box
                                component="span"
                                sx={{
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {item.url}
                              </Box>
                              <Iconify
                                icon="solar:arrow-right-up-linear"
                                width={13}
                                sx={{ flexShrink: 0 }}
                              />
                            </Link>
                          </Tooltip>

                          {/* Razones de coincidencia */}
                          {Array.isArray(item.match_reasons) && item.match_reasons.length > 0 && (
                            <Typography
                              variant="caption"
                              sx={{ color: 'text.secondary', fontSize: '0.7rem' }}
                            >
                              Coincidencia:{' '}
                              {item.match_reasons
                                .filter((r) => r !== 'Posible accesorio')
                                .join(' · ')}
                            </Typography>
                          )}
                        </Stack>

                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                          sx={{ flexShrink: 0 }}
                        >
                          {!isAdded && !item.is_dismissed && (
                            <Tooltip
                              title="Descartar sugerencia (no volver a mostrar para este producto)"
                              placement="top"
                            >
                              <span>
                                <IconButton
                                  size="small"
                                  color="default"
                                  disabled={isSubmitting || dismissingUrl === item.url}
                                  onClick={() => handleDismissSuggestion(item)}
                                  aria-label="Descartar sugerencia"
                                >
                                  {dismissingUrl === item.url ? (
                                    <CircularProgress size={14} />
                                  ) : (
                                    <Iconify icon="solar:eye-closed-bold" width={17} />
                                  )}
                                </IconButton>
                              </span>
                            </Tooltip>
                          )}

                          <Button
                            size="small"
                            variant={isAdded ? 'contained' : 'outlined'}
                            color={isAdded ? 'success' : 'primary'}
                            disabled={isSubmitting || dismissingUrl === item.url}
                            onClick={() => handleToggleSuggestionUrl(item.url)}
                            startIcon={
                              <Iconify
                                icon={isAdded ? 'eva:checkmark-fill' : 'mingcute:add-line'}
                                width={15}
                              />
                            }
                            sx={{
                              flexShrink: 0,
                              minWidth: 102,
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isAdded ? 'Agregada' : 'Agregar'}
                          </Button>
                        </Stack>
                      </Stack>
                    );
                  })}
                </Stack>
              )}
            </Stack>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={onClose} color="inherit" disabled={isSubmitting}>
            Cancelar
          </Button>

          <LoadingButton
            type="submit"
            variant="contained"
            color="primary"
            loading={isSubmitting}
            disabled={parsedLines.length === 0}
            startIcon={<Iconify icon="mingcute:add-line" />}
          >
            {validUrls.length > 1
              ? `Registrar ${validUrls.length} URLs`
              : validUrls.length === 1
                ? 'Registrar 1 URL'
                : 'Registrar URLs'}
          </LoadingButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

PreciosCompetidorAddDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  product: PropTypes.shape({
    id: PropTypes.number,
    brand: PropTypes.string,
    model: PropTypes.string,
    mpn: PropTypes.string,
    full_name: PropTypes.string,
    name: PropTypes.string,
    competitor_urls_count: PropTypes.number,
  }),
  onSuccess: PropTypes.func,
};
