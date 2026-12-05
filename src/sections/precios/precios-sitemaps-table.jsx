'use client';

import { useState, useEffect, useCallback } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import TableRow from '@mui/material/TableRow';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import TableContainer from '@mui/material/TableContainer';
import CircularProgress from '@mui/material/CircularProgress';

import {
  getSitemapsPrecios,
  eliminarSitemapCompetidor,
  sincronizarSitemapCompetidor,
} from 'src/actions/precios';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';

import { PreciosSitemapFormDialog } from './precios-sitemap-form-dialog';

// ----------------------------------------------------------------------

function SummaryCard({ title, value, icon, color = 'primary.main' }) {
  return (
    <Card sx={{ p: 2.25, borderRadius: 2 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2}>
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            {Number(value || 0).toLocaleString()}
          </Typography>
        </Stack>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            bgcolor: 'background.neutral',
            color,
          }}
        >
          <Iconify icon={icon} width={24} />
        </Box>
      </Stack>
    </Card>
  );
}

export function PreciosSitemapsTable() {
  const [isLoading, setIsLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    total_sitemaps: 0,
    active_sitemaps: 0,
    error_sitemaps: 0,
    total_indexed_urls: 0,
  });

  const [syncingId, setSyncingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [openFormDialog, setOpenFormDialog] = useState(false);
  const [editingSitemap, setEditingSitemap] = useState(null);

  const fetchSitemaps = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getSitemapsPrecios();
      if (res) {
        setRows(Array.isArray(res.rows) ? res.rows : []);
        if (res.summary) {
          setSummary(res.summary);
        }
      }
    } catch (error) {
      console.error('Error cargando sitemaps:', error);
      toast.error('Error al cargar los sitemaps de competencia');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSitemaps();
  }, [fetchSitemaps]);

  const handleOpenCreate = () => {
    setEditingSitemap(null);
    setOpenFormDialog(true);
  };

  const handleOpenEdit = (row) => {
    setEditingSitemap(row);
    setOpenFormDialog(true);
  };

  const handleCloseForm = () => {
    setOpenFormDialog(false);
    setEditingSitemap(null);
  };

  const handleSync = async (row) => {
    setSyncingId(row.id);
    try {
      const res = await sincronizarSitemapCompetidor(row.id, true);
      if (res?.success) {
        toast.success(res.message || `Sitemap de ${row.domain} sincronizado`);
        fetchSitemaps();
      } else if (res?.already_running) {
        toast.warning(res.message || 'Ya hay una sincronización de sitemap en ejecución.');
      } else {
        toast.error(res?.message || `Error al sincronizar ${row.domain}`);
        fetchSitemaps();
      }
    } catch (error) {
      console.error('Error sincronizando sitemap:', error);
      toast.error('Ocurrió un error al sincronizar el sitemap');
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async (row) => {
    const confirmed = window.confirm(
      `¿Eliminar el sitemap de ${row.domain}?\n\nTambién se eliminarán sus ${Number(
        row.urls_count || 0
      ).toLocaleString()} URLs indexadas (las URLs ya registradas en productos monitoreados NO se ven afectadas).`
    );
    if (!confirmed) return;

    setDeletingId(row.id);
    try {
      const res = await eliminarSitemapCompetidor(row.id);
      if (res?.success) {
        toast.success(res.message || 'Sitemap eliminado correctamente');
        fetchSitemaps();
      } else {
        toast.error(res?.message || 'Error al eliminar el sitemap');
      }
    } catch (error) {
      console.error('Error eliminando sitemap:', error);
      toast.error('Ocurrió un error al eliminar el sitemap');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <PreciosSitemapFormDialog
        open={openFormDialog}
        onClose={handleCloseForm}
        sitemap={editingSitemap}
        onSuccess={fetchSitemaps}
      />

      <Stack spacing={3}>
        {/* Resumen KPI */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard
              title="Sitemaps registrados"
              value={summary.total_sitemaps}
              icon="solar:globus-bold-duotone"
              color="primary.main"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard
              title="Sitemaps activos"
              value={summary.active_sitemaps}
              icon="solar:check-circle-bold-duotone"
              color="success.main"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard
              title="URLs activas indexadas"
              value={summary.total_indexed_urls}
              icon="solar:link-circle-bold-duotone"
              color="info.main"
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <SummaryCard
              title="Sitemaps con error"
              value={summary.error_sitemaps}
              icon="solar:danger-triangle-bold-duotone"
              color={summary.error_sitemaps > 0 ? 'error.main' : 'text.disabled'}
            />
          </Grid>
        </Grid>

        {/* Tabla principal */}
        <Card sx={{ borderRadius: 2 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            justifyContent="space-between"
            spacing={1.5}
            sx={{ p: 2.5, borderBottom: (th) => `1px solid ${th.palette.divider}` }}
          >
            <Stack spacing={0.35}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                Sitemaps de la Competencia
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Índice compartido entre tiendas hermanas para sugerir URLs automáticamente. La
                sincronización programada actualiza 1 sitemap pendiente por día (cada 7 días por
                sitio).
              </Typography>
            </Stack>

            <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
              <Button
                variant="outlined"
                color="inherit"
                disabled={isLoading || syncingId !== null}
                onClick={fetchSitemaps}
                startIcon={<Iconify icon="solar:refresh-bold" width={16} />}
              >
                Actualizar
              </Button>
              <Button
                variant="contained"
                color="primary"
                disabled={syncingId !== null}
                onClick={handleOpenCreate}
                startIcon={<Iconify icon="mingcute:add-line" width={18} />}
              >
                Agregar sitemap
              </Button>
            </Stack>
          </Stack>

          {isLoading ? (
            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              spacing={1.5}
              sx={{ py: 8 }}
            >
              <CircularProgress size={24} />
              <Typography variant="body2" color="text.secondary">
                Cargando sitemaps...
              </Typography>
            </Stack>
          ) : rows.length === 0 ? (
            <EmptyContent
              title="No hay sitemaps registrados"
              description="Registra el sitemap de tus competidores principales para activar las sugerencias automáticas de URLs."
              action={
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleOpenCreate}
                  startIcon={<Iconify icon="mingcute:add-line" />}
                  sx={{ mt: 2 }}
                >
                  Agregar primer sitemap
                </Button>
              }
              sx={{ py: 7 }}
            />
          ) : (
            <TableContainer>
              <Table sx={{ minWidth: 880 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Dominio y URL del sitemap</TableCell>
                    <TableCell>Filtros configurados</TableCell>
                    <TableCell align="right">URLs indexadas</TableCell>
                    <TableCell>Última sincronización / Estado</TableCell>
                    <TableCell align="right">Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => {
                    const isRowSyncing = syncingId === row.id;
                    const isRowDeleting = deletingId === row.id;
                    const hasFilters = Boolean(
                      row.sub_sitemap_pattern || row.include_pattern || row.exclude_pattern
                    );

                    return (
                      <TableRow key={row.id} hover>
                        <TableCell sx={{ maxWidth: 360 }}>
                          <Stack spacing={0.5}>
                            <Stack direction="row" alignItems="center" spacing={0.75}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                {row.domain}
                              </Typography>
                              <Chip
                                size="small"
                                variant="soft"
                                color={row.is_active ? 'success' : 'default'}
                                label={row.is_active ? 'Activo' : 'Inactivo'}
                                sx={{ height: 20, fontSize: '0.68rem' }}
                              />
                            </Stack>
                            <Tooltip title={row.sitemap_url} placement="bottom-start">
                              <Link
                                href={row.sitemap_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="caption"
                                sx={{
                                  fontFamily: 'monospace',
                                  fontSize: '0.75rem',
                                  color: 'text.secondary',
                                  display: 'inline-block',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                  maxWidth: 340,
                                }}
                              >
                                {row.sitemap_url}
                              </Link>
                            </Tooltip>
                          </Stack>
                        </TableCell>

                        <TableCell>
                          {hasFilters ? (
                            <Stack spacing={0.5} alignItems="flex-start">
                              {row.sub_sitemap_pattern && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  label={`Sub-SM: ${row.sub_sitemap_pattern}`}
                                  sx={{ height: 21, fontSize: '0.7rem' }}
                                />
                              )}
                              {row.include_pattern && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="primary"
                                  label={`Incluir: ${row.include_pattern}`}
                                  sx={{ height: 21, fontSize: '0.7rem' }}
                                />
                              )}
                              {row.exclude_pattern && (
                                <Chip
                                  size="small"
                                  variant="outlined"
                                  color="warning"
                                  label={`Excluir: ${row.exclude_pattern}`}
                                  sx={{ height: 21, fontSize: '0.7rem' }}
                                />
                              )}
                            </Stack>
                          ) : (
                            <Typography variant="caption" color="text.disabled">
                              Sin filtros
                            </Typography>
                          )}
                        </TableCell>

                        <TableCell align="right">
                          <Stack spacing={0.25} alignItems="flex-end">
                            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                              {Number(row.urls_count || 0).toLocaleString()}
                            </Typography>
                            {row.sub_sitemaps_count > 0 && (
                              <Typography variant="caption" color="text.secondary">
                                {row.sub_sitemaps_count} sub-sitemap
                                {row.sub_sitemaps_count === 1 ? '' : 's'}
                              </Typography>
                            )}
                          </Stack>
                        </TableCell>

                        <TableCell sx={{ maxWidth: 260 }}>
                          <Stack spacing={0.5} alignItems="flex-start">
                            <Typography variant="caption" color="text.secondary">
                              {row.last_fetched_at || 'Nunca sincronizado'}
                            </Typography>

                            {row.last_error ? (
                              <Tooltip title={row.last_error} placement="top">
                                <Chip
                                  size="small"
                                  variant="soft"
                                  color="error"
                                  icon={<Iconify icon="solar:danger-triangle-bold" width={13} />}
                                  label={
                                    row.last_error.length > 34
                                      ? `${row.last_error.slice(0, 34)}...`
                                      : row.last_error
                                  }
                                  sx={{ height: 22, fontSize: '0.7rem' }}
                                />
                              </Tooltip>
                            ) : row.last_fetched_at ? (
                              <Chip
                                size="small"
                                variant="soft"
                                color="success"
                                icon={<Iconify icon="eva:checkmark-circle-2-fill" width={13} />}
                                label="OK"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            ) : (
                              <Chip
                                size="small"
                                variant="outlined"
                                label="Pendiente"
                                sx={{ height: 20, fontSize: '0.7rem' }}
                              />
                            )}
                          </Stack>
                        </TableCell>

                        <TableCell align="right">
                          <Stack
                            direction="row"
                            alignItems="center"
                            justifyContent="flex-end"
                            spacing={0.5}
                          >
                            <LoadingButton
                              size="small"
                              variant="outlined"
                              color="primary"
                              loading={isRowSyncing}
                              disabled={
                                (syncingId !== null && !isRowSyncing) || deletingId !== null
                              }
                              onClick={() => handleSync(row)}
                              startIcon={<Iconify icon="solar:refresh-bold" width={14} />}
                              sx={{ whiteSpace: 'nowrap', px: 1.25 }}
                            >
                              Sincronizar
                            </LoadingButton>

                            <Tooltip title="Editar configuración" placement="top">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={syncingId !== null || deletingId !== null}
                                  onClick={() => handleOpenEdit(row)}
                                >
                                  <Iconify icon="solar:pen-bold" width={17} />
                                </IconButton>
                              </span>
                            </Tooltip>

                            <Tooltip title="Eliminar sitemap" placement="top">
                              <span>
                                <IconButton
                                  size="small"
                                  color="error"
                                  disabled={syncingId !== null || deletingId !== null}
                                  onClick={() => handleDelete(row)}
                                >
                                  {isRowDeleting ? (
                                    <CircularProgress size={15} color="error" />
                                  ) : (
                                    <Iconify icon="solar:trash-bin-trash-bold" width={17} />
                                  )}
                                </IconButton>
                              </span>
                            </Tooltip>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Stack>
    </>
  );
}
