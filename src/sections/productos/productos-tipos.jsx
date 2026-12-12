'use client';

import { useRef, useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';
import FormControlLabel from '@mui/material/FormControlLabel';

import { crearTipoProducto, procesarTiposProductos } from 'src/actions/productos';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

import ProductosTiposTabla from './productos-tipos-tabla';

// ----------------------------------------------------------------------

const ProductosTipos = () => {
  const tablaRef = useRef();
  const [isProcessing, setIsProcessing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [soloSinPlural, setSoloSinPlural] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoPlural, setNuevoPlural] = useState('');
  const [stats, setStats] = useState({ totalGeneral: 0, sinPluralCount: 0 });

  const handleRefreshTable = () => {
    tablaRef.current?.fetchTableData();
  };

  const handleProcesarTipos = async () => {
    setIsProcessing(true);
    const res = await procesarTiposProductos();
    setIsProcessing(false);

    if (res.type === 'error') {
      toast.error(res.message);
      return;
    }

    handleRefreshTable();
    toast.success(res.message);
  };

  const handleCrearTipo = async (e) => {
    e?.preventDefault();
    const nombreTrimmed = nuevoNombre.trim();
    const pluralTrimmed = nuevoPlural.trim();

    if (!nombreTrimmed) {
      toast.error('El nombre del tipo no puede estar vacío');
      return;
    }

    setIsCreating(true);
    const res = await crearTipoProducto(nombreTrimmed, pluralTrimmed);
    setIsCreating(false);

    if (res.type === 'error') {
      toast.error(res.message);
      return;
    }

    setNuevoNombre('');
    setNuevoPlural('');
    handleRefreshTable();
    toast.success(res.message);
  };

  return (
    <Card>
      <Box sx={{ p: 2, pb: 1 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          justifyContent="space-between"
          spacing={1.5}
          sx={{ mb: 2 }}
        >
          <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
            <Typography variant="h6">Tipos de productos (plurales)</Typography>
            {stats.totalGeneral > 0 && (
              <Chip
                size="small"
                color={stats.sinPluralCount > 0 ? 'warning' : 'success'}
                variant="soft"
                label={
                  stats.sinPluralCount > 0
                    ? `${stats.sinPluralCount} sin plural de ${stats.totalGeneral}`
                    : `${stats.totalGeneral} completos`
                }
              />
            )}
          </Stack>

          <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap" useFlexGap>
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={soloSinPlural}
                  onChange={(e) => setSoloSinPlural(e.target.checked)}
                />
              }
              label="Solo sin plural"
              sx={{ mr: 0 }}
            />
            <LoadingButton
              variant="outlined"
              color="primary"
              size="small"
              startIcon={<Iconify icon="streamline:arrow-reload-vertical-1-solid" />}
              loading={isProcessing}
              loadingPosition="start"
              onClick={handleProcesarTipos}
            >
              Sincronizar tipos
            </LoadingButton>
          </Stack>
        </Stack>

        <Stack
          component="form"
          onSubmit={handleCrearTipo}
          direction={{ xs: 'column', sm: 'row' }}
          spacing={1}
          sx={{ mb: 1 }}
        >
          <TextField
            size="small"
            label="Nuevo tipo (singular)"
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            inputProps={{ maxLength: 150 }}
            sx={{ flex: 1 }}
          />
          <TextField
            size="small"
            label="Plural (opcional)"
            value={nuevoPlural}
            onChange={(e) => setNuevoPlural(e.target.value)}
            inputProps={{ maxLength: 150 }}
            sx={{ flex: 1 }}
          />
          <LoadingButton
            type="submit"
            variant="outlined"
            color="primary"
            loading={isCreating}
            startIcon={<Iconify icon="mingcute:add-line" />}
            sx={{ flexShrink: 0 }}
          >
            Registrar
          </LoadingButton>
        </Stack>
      </Box>

      <ProductosTiposTabla
        ref={tablaRef}
        soloSinPlural={soloSinPlural}
        onStatsChange={setStats}
      />
    </Card>
  );
};

export default ProductosTipos;
