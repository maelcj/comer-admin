'use client';

import PropTypes from 'prop-types';
import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Switch from '@mui/material/Switch';
import Divider from '@mui/material/Divider';
import Checkbox from '@mui/material/Checkbox';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import LoadingButton from '@mui/lab/LoadingButton';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import FormControlLabel from '@mui/material/FormControlLabel';

import {
  guardarSitemapCompetidor,
  descubrirSitemapsCompetidor,
  sincronizarSitemapCompetidor,
} from 'src/actions/precios';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

// ----------------------------------------------------------------------

export function PreciosSitemapFormDialog({ open, onClose, sitemap, onSuccess }) {
  const isEdit = Boolean(sitemap?.id);

  // Descubrimiento rápido por dominio
  const [discoverDomain, setDiscoverDomain] = useState('');
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [discoveredSitemaps, setDiscoveredSitemaps] = useState([]);
  const [discoverSource, setDiscoverSource] = useState('');
  const [discoverErrors, setDiscoverErrors] = useState([]);
  const [hasSearchedDiscover, setHasSearchedDiscover] = useState(false);

  // Campos del formulario
  const [sitemapUrl, setSitemapUrl] = useState('');
  const [domain, setDomain] = useState('');
  const [subSitemapPattern, setSubSitemapPattern] = useState('');
  const [includePattern, setIncludePattern] = useState('');
  const [excludePattern, setExcludePattern] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [syncAfterSave, setSyncAfterSave] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingStep, setSubmittingStep] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (open) {
      setDiscoverDomain('');
      setDiscoveredSitemaps([]);
      setDiscoverSource('');
      setDiscoverErrors([]);
      setHasSearchedDiscover(false);
      setFormError('');
      setSubmittingStep('');

      if (sitemap) {
        setSitemapUrl(sitemap.sitemap_url || '');
        setDomain(sitemap.domain || '');
        setSubSitemapPattern(sitemap.sub_sitemap_pattern || '');
        setIncludePattern(sitemap.include_pattern || '');
        setExcludePattern(sitemap.exclude_pattern || '');
        setIsActive(Boolean(sitemap.is_active));
        setSyncAfterSave(false);
      } else {
        setSitemapUrl('');
        setDomain('');
        setSubSitemapPattern('');
        setIncludePattern('');
        setExcludePattern('');
        setIsActive(true);
        setSyncAfterSave(true);
      }
    }
  }, [open, sitemap]);

  const handleDiscover = async () => {
    const cleanDomain = discoverDomain.trim();
    if (!cleanDomain) return;

    setIsDiscovering(true);
    setDiscoveredSitemaps([]);
    setDiscoverErrors([]);
    setDiscoverSource('');
    setHasSearchedDiscover(false);

    try {
      const res = await descubrirSitemapsCompetidor(cleanDomain);
      setHasSearchedDiscover(true);
      setDiscoveredSitemaps(Array.isArray(res?.sitemaps) ? res.sitemaps : []);
      setDiscoverSource(res?.source || 'none');
      setDiscoverErrors(Array.isArray(res?.errors) ? res.errors : []);

      if (res?.domain && !domain) {
        setDomain(res.domain);
      }
    } catch (error) {
      console.error('Error descubriendo sitemaps:', error);
      setHasSearchedDiscover(true);
      setDiscoverErrors(['No se pudo consultar el dominio.']);
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleSelectDiscovered = (url) => {
    setSitemapUrl(url);
    if (discoverDomain.trim()) {
      const cleaned = discoverDomain
        .trim()
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split('/')[0];
      if (cleaned) {
        setDomain(cleaned.toLowerCase());
      }
    }
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();

    const trimmedUrl = sitemapUrl.trim();
    if (!trimmedUrl) {
      setFormError('Debes ingresar la URL del sitemap.');
      return;
    }

    setIsSubmitting(true);
    setSubmittingStep('Guardando sitemap...');
    setFormError('');

    try {
      const payload = {
        sitemap_url: trimmedUrl,
        domain: domain.trim() || null,
        sub_sitemap_pattern: subSitemapPattern.trim() || null,
        include_pattern: includePattern.trim() || null,
        exclude_pattern: excludePattern.trim() || null,
        is_active: isActive,
      };
      if (isEdit) {
        payload.id = sitemap.id;
      }

      const saveRes = await guardarSitemapCompetidor(payload);
      if (!saveRes?.success) {
        setFormError(saveRes?.message || 'No se pudo guardar el sitemap.');
        toast.error(saveRes?.message || 'No se pudo guardar el sitemap.');
        return;
      }

      const savedId = saveRes?.sitemap?.id || sitemap?.id;

      if (syncAfterSave && savedId) {
        setSubmittingStep('Sincronizando e indexando URLs...');
        const syncRes = await sincronizarSitemapCompetidor(savedId, true);
        if (syncRes?.success) {
          toast.success(syncRes.message || 'Sitemap guardado y sincronizado correctamente');
        } else {
          toast.warning(
            syncRes?.message ||
              'El sitemap se guardó, pero ocurrió un error durante la sincronización inicial.'
          );
        }
      } else {
        toast.success(saveRes.message || 'Sitemap guardado correctamente');
      }

      onSuccess?.();
      onClose();
    } catch (error) {
      console.error('Error guardando sitemap:', error);
      toast.error('Ocurrió un error inesperado al guardar el sitemap');
    } finally {
      setIsSubmitting(false);
      setSubmittingStep('');
    }
  };

  return (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit}>
        <DialogTitle
          sx={{ pb: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <Iconify icon="solar:globus-bold-duotone" width={26} sx={{ color: 'primary.main' }} />
            <Typography variant="h6">
              {isEdit ? `Editar Sitemap (${sitemap?.domain})` : 'Agregar Sitemap de Competencia'}
            </Typography>
          </Stack>
          <IconButton onClick={onClose} size="small" disabled={isSubmitting}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ py: 2.5 }}>
          <Stack spacing={2.5}>
            {/* Descubrimiento rápido solo en modo creación */}
            {!isEdit && (
              <>
                <Stack
                  spacing={1.25}
                  sx={{
                    p: 2,
                    borderRadius: 1.5,
                    bgcolor: 'background.neutral',
                    border: (th) => `1px solid ${th.palette.divider}`,
                  }}
                >
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <Iconify
                      icon="solar:magnifer-bold-duotone"
                      width={18}
                      sx={{ color: 'primary.main' }}
                    />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      Descubrir sitemaps automáticamente (opcional)
                    </Typography>
                  </Stack>

                  <Typography variant="caption" color="text.secondary">
                    Ingresa el dominio de un competidor (ej. <code>casamyers.com.mx</code>) para
                    buscar sus sitemaps públicos desde <code>robots.txt</code> y rutas estándar.
                  </Typography>

                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    <TextField
                      size="small"
                      fullWidth
                      placeholder="ej. casamyers.com.mx"
                      value={discoverDomain}
                      onChange={(e) => setDiscoverDomain(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleDiscover();
                        }
                      }}
                      disabled={isDiscovering || isSubmitting}
                    />
                    <LoadingButton
                      variant="outlined"
                      color="primary"
                      loading={isDiscovering}
                      disabled={!discoverDomain.trim() || isSubmitting}
                      onClick={handleDiscover}
                      startIcon={<Iconify icon="eva:search-fill" width={16} />}
                      sx={{ whiteSpace: 'nowrap', minWidth: 130 }}
                    >
                      Descubrir
                    </LoadingButton>
                  </Stack>

                  {hasSearchedDiscover && discoveredSitemaps.length > 0 && (
                    <Stack spacing={0.75} sx={{ pt: 0.5 }}>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: 'success.dark' }}>
                        Sitemaps encontrados ({discoveredSitemaps.length} · fuente: {discoverSource}
                        ). Haz clic para seleccionar uno:
                      </Typography>
                      <Stack spacing={0.75}>
                        {discoveredSitemaps.map((url) => {
                          const isSelected = sitemapUrl.trim() === url;
                          return (
                            <Stack
                              key={url}
                              direction="row"
                              alignItems="center"
                              justifyContent="space-between"
                              spacing={1}
                              sx={{
                                px: 1.25,
                                py: 0.75,
                                borderRadius: 1,
                                bgcolor: 'background.paper',
                                border: (th) =>
                                  `1px solid ${isSelected ? th.palette.primary.main : th.palette.divider}`,
                              }}
                            >
                              <Box
                                component="span"
                                sx={{
                                  fontFamily: 'monospace',
                                  fontSize: '0.78rem',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {url}
                              </Box>
                              <Button
                                size="small"
                                variant={isSelected ? 'contained' : 'outlined'}
                                onClick={() => handleSelectDiscovered(url)}
                                sx={{ flexShrink: 0, py: 0.25 }}
                              >
                                {isSelected ? 'Seleccionado' : 'Usar'}
                              </Button>
                            </Stack>
                          );
                        })}
                      </Stack>
                    </Stack>
                  )}

                  {hasSearchedDiscover && discoveredSitemaps.length === 0 && (
                    <Alert severity="warning" variant="outlined" sx={{ py: 0.5 }}>
                      <Typography variant="caption" component="div" sx={{ fontWeight: 600 }}>
                        No se encontraron sitemaps públicos automáticamente.
                      </Typography>
                      {discoverErrors.length > 0 && (
                        <Typography variant="caption" component="div" color="text.secondary">
                          {discoverErrors.slice(0, 2).join(' · ')}
                        </Typography>
                      )}
                    </Alert>
                  )}
                </Stack>

                <Divider />
              </>
            )}

            {formError && (
              <Alert severity="error" variant="outlined">
                {formError}
              </Alert>
            )}

            {/* Campos principales */}
            <TextField
              required
              fullWidth
              label="URL del sitemap"
              placeholder="https://tienda-competidor.com/sitemap_index.xml"
              value={sitemapUrl}
              onChange={(e) => {
                setSitemapUrl(e.target.value);
                if (formError) setFormError('');
              }}
              disabled={isSubmitting}
              helperText="Soporta sitemap XML, sitemap index recursivo y archivos comprimidos .xml.gz."
              inputProps={{ style: { fontFamily: 'monospace', fontSize: '0.85rem' } }}
            />

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                fullWidth
                label="Dominio de la tienda (opcional)"
                placeholder="ej. raiker.com.mx"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                disabled={isSubmitting}
                helperText="Se deduce de la URL automáticamente. Útil si el sitemap está en un CDN."
              />

              <TextField
                fullWidth
                label="Filtro de sub-sitemaps (opcional)"
                placeholder="ej. product-sitemap"
                value={subSitemapPattern}
                onChange={(e) => setSubSitemapPattern(e.target.value)}
                disabled={isSubmitting}
                helperText="En sitemap index, procesa solo sub-sitemaps que coincidan (separa varios con coma o |)."
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                fullWidth
                label="Patrón de inclusión de URLs (opcional)"
                placeholder="ej. /productos/,/producto/,/p/"
                value={includePattern}
                onChange={(e) => setIncludePattern(e.target.value)}
                disabled={isSubmitting}
                helperText="Conserva solo URLs cuya ruta contenga alguno de estos textos (o regex #...#)."
              />

              <TextField
                fullWidth
                label="Patrón de exclusión de URLs (opcional)"
                placeholder="ej. /blog/,/pages/,/categoria/"
                value={excludePattern}
                onChange={(e) => setExcludePattern(e.target.value)}
                disabled={isSubmitting}
                helperText="Descarta URLs cuya ruta contenga alguno de estos textos."
              />
            </Stack>

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
              sx={{ pt: 0.5 }}
            >
              <FormControlLabel
                control={
                  <Switch
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    disabled={isSubmitting}
                  />
                }
                label={
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <Typography variant="body2">Sitemap activo</Typography>
                    <Chip
                      size="small"
                      variant="soft"
                      color={isActive ? 'success' : 'default'}
                      label={isActive ? 'Incluido en cron' : 'Pausado'}
                      sx={{ height: 20, fontSize: '0.7rem' }}
                    />
                  </Stack>
                }
              />

              <FormControlLabel
                control={
                  <Checkbox
                    checked={syncAfterSave}
                    onChange={(e) => setSyncAfterSave(e.target.checked)}
                    disabled={isSubmitting}
                  />
                }
                label={
                  <Typography variant="body2">Sincronizar e indexar URLs al guardar</Typography>
                }
              />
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
            startIcon={<Iconify icon="eva:checkmark-fill" />}
          >
            {submittingStep || (isEdit ? 'Guardar cambios' : 'Guardar sitemap')}
          </LoadingButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

PreciosSitemapFormDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  sitemap: PropTypes.shape({
    id: PropTypes.number,
    domain: PropTypes.string,
    sitemap_url: PropTypes.string,
    sub_sitemap_pattern: PropTypes.string,
    include_pattern: PropTypes.string,
    exclude_pattern: PropTypes.string,
    is_active: PropTypes.bool,
  }),
  onSuccess: PropTypes.func,
};
