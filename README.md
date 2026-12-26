<div align="center">

# ASISTENTE VISUAL Y DE SEGURIDAD PARA PERSONAS CON DISCAPACIDAD VISUAL (`tesis_asistente`)

**Sistema móvil híbrido (Android Nativo + React/Capacitor + Fastify/PostgreSQL) de asistencia en navegación, lectura OCR/VQA multimodal con IA en la nube y local (On-Device), y despacho automático de alertas SOS ante caídas inerciales.**

![Versión](https://img.shields.io/badge/versi%C3%B3n-1.0.75-2563eb)
![Licencia](https://img.shields.io/badge/licencia-ISC-16a34a)
![Backend](https://img.shields.io/badge/backend-Fastify%205.2%20%2B%20Prisma%206.4-0f172a)
![Frontend](https://img.shields.io/badge/frontend-React%2019.3%20%2B%20Capacitor%208.6-0284c7)
![Android](https://img.shields.io/badge/android-API%2036%20Kotlin%202.3%20%2B%20ONNX%20YOLO%20%2B%20ML%20Kit%20Offline-7c3aed)
![Tests Backend](https://img.shields.io/badge/tests%20backend-37%2F37%20passed-16a34a)
![Tests Frontend](https://img.shields.io/badge/tests%20frontend-76%2F76%20passed%20(9%2F9%20suites)-16a34a)

[Inicio Rápido](#s0-2) · [Arquitectura C4](#s6) · [Modelos de IA Híbridos](#s7) · [Contratos de API](#s10) · [Changelog](#s25-3)

</div>

> [!NOTE]
> **Estado:** MVP / Producción Académica (Tesis de Ingeniería) · **Versión actual:** `1.0.75` · **Última actualización:** `2026-11-29` · **Repositorio:** `tesis_asistente`

---

<a id="toc"></a>

## Tabla de Contenido

- [ASISTENTE VISUAL Y DE SEGURIDAD PARA PERSONAS CON DISCAPACIDAD VISUAL (`tesis_asistente`)](#asistente-visual-y-de-seguridad-para-personas-con-discapacidad-visual-tesis_asistente)
  - [Tabla de Contenido](#tabla-de-contenido)
    - [Navegación rápida por rol](#navegación-rápida-por-rol)
  - [0. Resumen ejecutivo y Quick Start](#0-resumen-ejecutivo-y-quick-start)
    - [0.1 Resumen (TL;DR)](#01-resumen-tldr)
    - [0.2 Quick Start (≤ 5 comandos)](#02-quick-start--5-comandos)
    - [0.3 Demo y capturas](#03-demo-y-capturas)
    - [0.4 Estado y versión](#04-estado-y-versión)
  - [1. Objetivos del sistema](#1-objetivos-del-sistema)
    - [1.1 Problema y contexto](#11-problema-y-contexto)
    - [1.2 Objetivo general](#12-objetivo-general)
    - [1.3 Objetivos específicos (SMART)](#13-objetivos-específicos-smart)
    - [1.4 Alcance (incluye / excluye)](#14-alcance-incluye--excluye)
    - [1.5 Supuestos, restricciones y dependencias](#15-supuestos-restricciones-y-dependencias)
    - [1.6 Indicadores de éxito (KPI)](#16-indicadores-de-éxito-kpi)
  - [2. Público objetivo, actores y valor operativo](#2-público-objetivo-actores-y-valor-operativo)
    - [2.1 Actores y matriz RACI](#21-actores-y-matriz-raci)
      - [Matriz RACI por actividad principal](#matriz-raci-por-actividad-principal)
    - [2.2 Personas y necesidades](#22-personas-y-necesidades)
    - [2.3 Propuesta de valor e impacto](#23-propuesta-de-valor-e-impacto)
  - [3. Módulos funcionales](#3-módulos-funcionales)
    - [3.1 Mapa de módulos](#31-mapa-de-módulos)
    - [3.2 Identidad, autenticación y autorización (IAM)](#32-identidad-autenticación-y-autorización-iam)
    - [3.3 Entidades maestras](#33-entidades-maestras)
    - [3.4 Procesamiento transaccional y flujo de negocio](#34-procesamiento-transaccional-y-flujo-de-negocio)
    - [3.5 Integraciones y componentes especializados](#35-integraciones-y-componentes-especializados)
    - [3.6 Trazabilidad, auditoría y notificaciones](#36-trazabilidad-auditoría-y-notificaciones)
    - [3.7 Módulos propios del dominio](#37-módulos-propios-del-dominio)
  - [4. Estado del arte, estándares y justificación](#4-estado-del-arte-estándares-y-justificación)
    - [4.1 Marco teórico y conceptual](#41-marco-teórico-y-conceptual)
    - [4.2 Estándares y buenas prácticas aplicados](#42-estándares-y-buenas-prácticas-aplicados)
    - [4.3 Alternativas evaluadas](#43-alternativas-evaluadas)
    - [4.4 Justificación de decisiones clave](#44-justificación-de-decisiones-clave)
  - [5. Pila tecnológica](#5-pila-tecnológica)
    - [5.1 Frontend y Puente Nativo Android](#51-frontend-y-puente-nativo-android)
    - [5.2 Backend API](#52-backend-api)
    - [5.3 Persistencia y caché](#53-persistencia-y-caché)
    - [5.4 IA / ML (Nube y Local On-Device)](#54-ia--ml-nube-y-local-on-device)
    - [5.5 Infraestructura y DevOps](#55-infraestructura-y-devops)
    - [5.6 Herramientas de desarrollo y calidad](#56-herramientas-de-desarrollo-y-calidad)
    - [5.7 Dependencias críticas y licencias](#57-dependencias-críticas-y-licencias)
  - [6. Arquitectura de software y topología](#6-arquitectura-de-software-y-topología)
    - [6.1 Visión y principios](#61-visión-y-principios)
    - [6.2 Contexto del sistema (C4-1)](#62-contexto-del-sistema-c4-1)
    - [6.3 Contenedores y capas (C4-2)](#63-contenedores-y-capas-c4-2)
    - [6.4 Componentes (C4-3)](#64-componentes-c4-3)
    - [6.5 Patrones y decisiones (ADR)](#65-patrones-y-decisiones-adr)
    - [6.6 Estructura del repositorio](#66-estructura-del-repositorio)
    - [6.7 Topología de despliegue](#67-topología-de-despliegue)
  - [7. Inteligencia artificial y modelos](#7-inteligencia-artificial-y-modelos)
    - [7.1 Clasificación del uso de IA](#71-clasificación-del-uso-de-ia)
    - [7.2 Inventario de modelos](#72-inventario-de-modelos)
    - [7.3 Pipeline de inferencia](#73-pipeline-de-inferencia)
    - [7.4 Integración por API externa](#74-integración-por-api-externa)
    - [7.5 Modelos locales](#75-modelos-locales)
    - [7.6 Modelo entrenado en el proyecto](#76-modelo-entrenado-en-el-proyecto)
    - [7.7 RAG, agentes y herramientas](#77-rag-agentes-y-herramientas)
    - [7.8 Evaluación y métricas](#78-evaluación-y-métricas)
    - [7.9 Degradación y fallback](#79-degradación-y-fallback)
    - [7.10 Costos, latencia y hardware](#710-costos-latencia-y-hardware)
    - [7.11 IA responsable, privacidad y licencias](#711-ia-responsable-privacidad-y-licencias)
  - [8. Reglas de negocio y motores de procesamiento](#8-reglas-de-negocio-y-motores-de-procesamiento)
    - [8.1 Reglas declarativas del dominio](#81-reglas-declarativas-del-dominio)
    - [8.2 Algoritmos de validación, cálculo o inferencia](#82-algoritmos-de-validación-cálculo-o-inferencia)
      - [Algoritmo 1: Detección Inercial de Caídas 24/7 y Alarma Nativa (`InertialFallDetector.ts` e `InertialFallForegroundService.kt`)](#algoritmo-1-detección-inercial-de-caídas-247-y-alarma-nativa-inertialfalldetectorts-e-inertialfallforegroundservicekt)
      - [Algoritmo 2: Fusión Espacial Dual YOLO y Respaldo ML Kit / EfficientNet-Lite2 (`YoloOnnxEngine.kt` y `LocalVisionEngine.kt`)](#algoritmo-2-fusión-espacial-dual-yolo-y-respaldo-ml-kit--efficientnet-lite2-yoloonnxenginekt-y-localvisionenginekt)
    - [8.3 Políticas de degradación y tolerancia a fallos](#83-políticas-de-degradación-y-tolerancia-a-fallos)
    - [8.4 Parámetros configurables](#84-parámetros-configurables)
  - [9. Modelo de datos y persistencia](#9-modelo-de-datos-y-persistencia)
    - [9.1 Diagrama entidad-relación](#91-diagrama-entidad-relación)
    - [9.2 Diccionario de datos](#92-diccionario-de-datos)
    - [9.3 Índices, restricciones e integridad](#93-índices-restricciones-e-integridad)
    - [9.4 Migraciones y datos semilla](#94-migraciones-y-datos-semilla)
    - [9.5 Retención, respaldo y ciclo de vida del dato](#95-retención-respaldo-y-ciclo-de-vida-del-dato)
    - [9.6 Almacenes no relacionales, vectoriales y de archivos](#96-almacenes-no-relacionales-vectoriales-y-de-archivos)
  - [10. Contratos de API e integraciones](#10-contratos-de-api-e-integraciones)
    - [10.1 Convenciones](#101-convenciones)
    - [10.2 Catálogo de endpoints](#102-catálogo-de-endpoints)
      - [Ejemplos de peticiones críticas (`curl`)](#ejemplos-de-peticiones-críticas-curl)
    - [10.3 Esquema de errores](#103-esquema-de-errores)
    - [10.4 Autenticación y límites de uso](#104-autenticación-y-límites-de-uso)
    - [10.5 Eventos, WebSocket y colas](#105-eventos-websocket-y-colas)
    - [10.6 Integraciones externas](#106-integraciones-externas)
    - [10.7 Versionado y OpenAPI](#107-versionado-y-openapi)
  - [11. Requerimientos](#11-requerimientos)
    - [11.1 Funcionales (RF)](#111-funcionales-rf)
    - [11.2 No funcionales (RNF)](#112-no-funcionales-rnf)
    - [11.3 Restricciones](#113-restricciones)
    - [11.4 Matriz de trazabilidad](#114-matriz-de-trazabilidad)
  - [12. Historias de usuario](#12-historias-de-usuario)
    - [12.1 Épicas e historias](#121-épicas-e-historias)
    - [12.2 Criterios de aceptación (Gherkin)](#122-criterios-de-aceptación-gherkin)
  - [13. Casos de uso](#13-casos-de-uso)
    - [13.1 Diagrama de casos de uso](#131-diagrama-de-casos-de-uso)
    - [13.2 Especificación de casos de uso](#132-especificación-de-casos-de-uso)
  - [14. Experiencia de usuario, guía de estilos y navegación](#14-experiencia-de-usuario-guía-de-estilos-y-navegación)
    - [14.1 Principios y guía de estilos](#141-principios-y-guía-de-estilos)
    - [14.2 Tokens de diseño y accesibilidad](#142-tokens-de-diseño-y-accesibilidad)
    - [14.3 Topología de pantallas y navegación](#143-topología-de-pantallas-y-navegación)
    - [14.4 Recorrido de usuario](#144-recorrido-de-usuario)
    - [14.5 Wireframes y capturas](#145-wireframes-y-capturas)
  - [15. Flujos operacionales, estados y recorrido de datos](#15-flujos-operacionales-estados-y-recorrido-de-datos)
    - [15.1 Flujo de negocio principal](#151-flujo-de-negocio-principal)
    - [15.2 Máquina de estados](#152-máquina-de-estados)
    - [15.3 Secuencia end-to-end](#153-secuencia-end-to-end)
    - [15.4 Flujo de datos (DFD)](#154-flujo-de-datos-dfd)
    - [15.5 Diagramas complementarios](#155-diagramas-complementarios)
  - [16. Seguridad y privacidad](#16-seguridad-y-privacidad)
    - [16.1 Modelo de amenazas (STRIDE)](#161-modelo-de-amenazas-stride)
    - [16.2 Defensa en profundidad (Zero-Trust)](#162-defensa-en-profundidad-zero-trust)
    - [16.3 Autenticación y autorización](#163-autenticación-y-autorización)
    - [16.4 Datos sensibles, secretos y cifrado](#164-datos-sensibles-secretos-y-cifrado)
    - [16.5 Privacidad y cumplimiento normativo](#165-privacidad-y-cumplimiento-normativo)
    - [16.6 Cadena de suministro](#166-cadena-de-suministro)
    - [16.7 Seguridad específica de IA](#167-seguridad-específica-de-ia)
    - [16.8 Divulgación responsable](#168-divulgación-responsable)
  - [17. Calidad y pruebas](#17-calidad-y-pruebas)
    - [17.1 Estrategia de pruebas](#171-estrategia-de-pruebas)
    - [17.2 Cobertura y umbrales](#172-cobertura-y-umbrales)
    - [17.3 Pruebas no funcionales](#173-pruebas-no-funcionales)
    - [17.4 CI/CD y quality gates](#174-cicd-y-quality-gates)
    - [17.5 Calidad de código](#175-calidad-de-código)
  - [18. Instalación, configuración y despliegue](#18-instalación-configuración-y-despliegue)
    - [18.1 Requisitos del entorno](#181-requisitos-del-entorno)
    - [18.2 Variables de entorno](#182-variables-de-entorno)
    - [18.3 Puesta en marcha local y acceso global](#183-puesta-en-marcha-local-y-acceso-global)
      - [Terminal 1 — Servidor Backend API (Fastify + PostgreSQL)](#terminal-1--servidor-backend-api-fastify--postgresql)
      - [Terminal 2 — Túnel Global HTTPS (Cloudflare Tunnel)](#terminal-2--túnel-global-https-cloudflare-tunnel)
      - [Terminal 3 — Frontend en Navegador Web](#terminal-3--frontend-en-navegador-web)
    - [18.4 Contenedores](#184-contenedores)
    - [18.5 Despliegue a producción y compilación APK](#185-despliegue-a-producción-y-compilación-apk)
    - [18.6 Verificación post-despliegue y rollback](#186-verificación-post-despliegue-y-rollback)
  - [19. Equivalencia de entornos](#19-equivalencia-de-entornos)
    - [19.1 Matriz desarrollo / staging / producción](#191-matriz-desarrollo--staging--producción)
    - [19.2 Modo simulación y datos sintéticos](#192-modo-simulación-y-datos-sintéticos)
  - [20. Operación, observabilidad y continuidad](#20-operación-observabilidad-y-continuidad)
    - [20.1 Logging y trazas](#201-logging-y-trazas)
    - [20.2 Métricas, SLI/SLO y alertas](#202-métricas-slislo-y-alertas)
    - [20.3 Rendimiento y escalabilidad](#203-rendimiento-y-escalabilidad)
    - [20.4 Respaldo y recuperación ante desastres](#204-respaldo-y-recuperación-ante-desastres)
    - [20.5 Runbooks](#205-runbooks)
  - [21. Manual de usuario y protocolos operativos](#21-manual-de-usuario-y-protocolos-operativos)
    - [21.1 Acceso y roles](#211-acceso-y-roles)
    - [21.2 Procedimientos por rol](#212-procedimientos-por-rol)
      - [Procedimiento 1: Uso del Escáner Visual (Leer texto y Describir objeto)](#procedimiento-1-uso-del-escáner-visual-leer-texto-y-describir-objeto)
      - [Procedimiento 2: Activación y Cancelación de Alerta SOS](#procedimiento-2-activación-y-cancelación-de-alerta-sos)
    - [21.3 Mensajes del sistema y acciones recomendadas](#213-mensajes-del-sistema-y-acciones-recomendadas)
  - [22. Viabilidad y gestión de riesgos](#22-viabilidad-y-gestión-de-riesgos)
    - [22.1 Técnica](#221-técnica)
    - [22.2 Operativa](#222-operativa)
    - [22.3 Económica (TCO)](#223-económica-tco)
    - [22.4 Matriz de riesgos](#224-matriz-de-riesgos)
  - [23. Gestión del proyecto, metodología y cronograma](#23-gestión-del-proyecto-metodología-y-cronograma)
    - [23.1 Metodología](#231-metodología)
    - [23.2 Gobernanza y roles](#232-gobernanza-y-roles)
    - [23.3 Ramas y revisión de código](#233-ramas-y-revisión-de-código)
    - [23.4 Definition of Done (DoD)](#234-definition-of-done-dod)
    - [23.5 Cronograma (Gantt)](#235-cronograma-gantt)
    - [23.6 Roadmap y deuda técnica](#236-roadmap-y-deuda-técnica)
  - [24. Troubleshooting y FAQ](#24-troubleshooting-y-faq)
    - [24.1 Problemas comunes](#241-problemas-comunes)
    - [24.2 Preguntas frecuentes (FAQ)](#242-preguntas-frecuentes-faq)
    - [24.3 Cómo reportar un problema](#243-cómo-reportar-un-problema)
  - [25. Contribución, versionado y changelog](#25-contribución-versionado-y-changelog)
    - [25.1 Guía de contribución](#251-guía-de-contribución)
    - [25.2 Commits y versionado semántico](#252-commits-y-versionado-semántico)
    - [25.3 Changelog](#253-changelog)
      - [`[1.0.75]` — 2026-11-29](#1075--2026-11-29)
      - [`[1.0.67]` — 2026-11-23](#1067--2026-11-23)
      - [`[1.0.66]` — 2026-11-22](#1066--2026-11-22)
      - [`[1.0.60]` — 2026-11-19](#1060--2026-11-19)
      - [`[1.0.52]` — 2026-11-18](#1052--2026-11-18)
      - [`[1.0.51]` — 2026-11-18](#1051--2026-11-18)
      - [`[1.0.50]` — 2026-11-18](#1050--2026-11-18)
      - [`[1.0.49]` — 2026-11-12](#1049--2026-11-12)
      - [`[1.0.45]` — 2026-11-12](#1045--2026-11-12)
      - [`[1.0.40]` — 2026-11-11](#1040--2026-11-11)
      - [`[1.0.28]` — 2026-11-08](#1028--2026-11-08)
      - [`[1.0.27]` — 2026-11-08](#1027--2026-11-08)
      - [`[1.0.25]` — 2026-11-08](#1025--2026-11-08)
      - [`[1.0.21]` — 2026-11-08](#1021--2026-11-08)
      - [`[1.0.17]` — 2026-11-08](#1017--2026-11-08)
    - [25.4 Código de conducta](#254-código-de-conducta)
  - [26. Licencia, créditos y citación](#26-licencia-créditos-y-citación)
    - [26.1 Licencia](#261-licencia)
    - [26.2 Autores y agradecimientos](#262-autores-y-agradecimientos)
    - [26.3 Cómo citar](#263-cómo-citar)
  - [27. Glosario técnico](#27-glosario-técnico)
  - [28. Referencias](#28-referencias)
  - [Anexo A. Matriz de trazabilidad completa](#anexo-a-matriz-de-trazabilidad-completa)
  - [Anexo B. Registro de decisiones de arquitectura (ADR)](#anexo-b-registro-de-decisiones-de-arquitectura-adr)
    - [ADR-001: Arquitectura de Visión Híbrida (Cascada Gemini/Gemma Cloud + Motor Dual ONNX YOLOv8 + ML Kit Embebido)](#adr-001-arquitectura-de-visión-híbrida-cascada-geminigemma-cloud--motor-dual-onnx-yolov8--ml-kit-embebido)
    - [ADR-002: Política Estricta de Borrado Lógico (`Soft-Delete`) en Entidades Críticas](#adr-002-política-estricta-de-borrado-lógico-soft-delete-en-entidades-críticas)
    - [ADR-003: Captura con Botón Físico `KEYCODE_VOLUME_UP`, Verificación Proactiva de Red y `UtteranceProgressListener`](#adr-003-captura-con-botón-físico-keycode_volume_up-verificación-proactiva-de-red-y-utteranceprogresslistener)
  - [Anexo C. Checklist de entrega (`Definition of Done` del README)](#anexo-c-checklist-de-entrega-definition-of-done-del-readme)

### Navegación rápida por rol

| Si eres… | Empieza por |
| :--- | :--- |
| **Desarrollador nuevo** | [0.2 Quick Start](#s0-2) → [18. Instalación](#s18) → [6. Arquitectura](#s6) → [9. Modelo de datos](#s9) → [25. Contribución](#s25) |
| **DevOps / SRE** | [18. Instalación y APK](#s18) → [19. Entornos](#s19) → [20. Operación](#s20) → [6.7 Topología](#s6-7) → [17.4 Quality Gates](#s17-4) |
| **Seguridad / Auditor** | [16. Seguridad](#s16) → [9. Persistencia](#s9) → [20.1 Auditoría](#s20-1) → [22.4 Riesgos](#s22-4) → [Anexo A](#sA) |
| **Producto / Negocio** | [0.1 Resumen](#s0-1) → [1. Objetivos](#s1) → [2. Actores](#s2) → [11. Requerimientos](#s11) → [12. Historias](#s12) → [23.6 Roadmap](#s23-6) |
| **Evaluador académico / Tribunal de Tesis** | [1. Objetivos SMART](#s1) → [4. Estado del arte](#s4) → [7.8 Evaluación IA](#s7-8) → [22. Viabilidad](#s22) → [28. Referencias](#s28) |
| **Usuario final / Persona con discapacidad visual** | [0.3 Capacidades](#s0-3) → [21. Manual de usuario](#s21) → [24. Troubleshooting](#s24) |

---

<a id="s0"></a>
## 0. Resumen ejecutivo y Quick Start

Esta sección ofrece una síntesis inmediata del propósito del proyecto, su ficha técnica verificada y los comandos exactos para ponerlo en marcha en menos de 5 minutos.

<a id="s0-1"></a>
### 0.1 Resumen (TL;DR)

`tesis_asistente` es una plataforma de asistencia tecnológica integral orientada a personas con discapacidad visual. Combina una aplicación móvil nativa empaquetada con **Capacitor 8.6 + Android Kotlin 2.3 (compileSdk/targetSdk 36, minSdk 24)** y un backend **Fastify 5.2 + Prisma 6.4 + PostgreSQL**. Resuelve tres problemas críticos de autonomía diaria:
1. **Lectura de texto (OCR contextual) y descripción de objetos (VQA)** en el Escáner Visual (botones con estado **Leer / Pausar / Repetir**, lectura automática de pantalla con `useLecturaAutomatica` y botón físico **Subir Volumen**), operando en **modo híbrido**: con internet usa una cascada de **4 modelos cloud de alta cuota** (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`) con timeouts diferenciados (`12000 ms` primario / `18000 ms` respaldos Gemini / `6000 ms` Gemma 4), `1` reintento rápido tras `350 ms` en `503` y *circuit breaker* exclusivo ante `HTTP 429`; sin internet conmuta al motor local embebido en el APK (`mlkit-dual-bundled-v2`, sin descargas post-instalación): **Google ML Kit Text Recognition (`16.0.1`)** para OCR y **`YoloOnnxEngine.kt` (`onnxruntime-android:1.20.0`)** con **`yolov8l_seg.onnx` (`87.87 MB`, 80 clases COCO + máscaras `160x160`) + `yolov8m_oiv7.onnx` (`50.12 MB`, 601 clases Open Images V7)** fusionados por IoU y completitud de objeto en `LocalVisionEngine.kt` + `SpanishVisionDictionary.kt`, con respaldo de ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9`, `image-labeling-custom:17.0.3` con `efficientnet_lite2.tflite` de `6.83 MB`).
2. **Guía peatonal en tiempo real (Detección de Objetos)** exclusivamente con modelos cloud (`POST /api/vision/navigate`): captura **1 frame** (`384 px`, JPEG `0.52`) cada **`3.5 s`** (`CAPTURE_INTERVAL_MS = 3500`, timeout cliente `30000 ms`), devuelve análisis cualitativo por sectores izquierdo/centro/derecho (sin estimación de metros al carecer de LiDAR; `distancia_m: null`), riesgo (`BAJO`, `MEDIO`, `ALTO`), acción (`RECTO`, `IZQUIERDA`, `DERECHA`, `DETENERSE`) e `indicaciones_secuenciales` (2 oraciones breves) reproducidas en una **cola doble búfer TTS** (`PHRASE_GAP_MS = 250 ms`) con interrupción inmediata ante riesgo `ALTO` o transición a `DETENERSE`.
3. **Monitoreo inercial continuo 24/7 en segundo plano** (`InertialFallForegroundService.kt`, calibrado al **95% rigor estilo Apple Watch** con 2 patrones biomecánicos: caída libre `<0.28G` ≥`140 ms` + impacto `>=5.20G` & `>=4.80 rad/s` [o `>=7.50G` & `>=2.50 rad/s`]; choque severo directo `>=6.50G` + lineal `>=4.50G` & `>=5.50 rad/s`; más filtro de gravedad `tau = 0.18 s`, fallback angular suavizado sin giroscopio hardware, asentamiento `500 ms`, inmovilidad estricta `2200 ms` `<0.25G`/`<0.70 rad/s`, aborto por recuperación voluntaria y validación de inclinación `>=50°/55°`) y botón de pánico que disparan alarma nativa (`STREAM_ALARM` al 90% + pitido `ToneGenerator` + TTS + `FullScreenIntent` + detención con **2x Subir Volumen** o escucha continua `escucharContinuo` de *"Cancelar"*) y despachan alertas SOS geolocalizadas por correo electrónico (SMTP Nodemailer con geocodificación inversa OpenStreetMap Nominatim).

| Dimensión | Valor verificado en repositorio |
| :--- | :--- |
| **Tipo de sistema** | Monorepo Full-Stack + Aplicación Móvil Híbrida Android (`frontend/` + `backend/`) |
| **Stack principal** | TypeScript, React `19.3.1`, Vite `8.3.6`, Capacitor `8.6.0`, Kotlin `2.3.20`, Fastify `5.2.1`, Prisma `6.4.1`, PostgreSQL |
| **Modo de IA** | **Híbrido** (Cloud `v1beta`: cascada de 4 modelos `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it` con *circuit breaker* en `429` · Local embebido `mlkit-dual-bundled-v2`: `LocalVisionEngine.kt` + `YoloOnnxEngine.kt` con `yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` en `onnxruntime-android:1.20.0`, Google ML Kit `text-recognition:16.0.1` + respaldo `object-detection`/`image-labeling`/`efficientnet_lite2.tflite`) |
| **Compatibilidad Accesibilidad** | Coexistencia nativa con **Android TalkBack** (`AccessibilityManager`), lectura automática de pantallas (`useLecturaAutomatica.ts` + `textosPantalla.ts`), pausa automática de escucha al hablar (`VoiceEngine.ts`), etiquetas `sr-only` para **Google Voice Access** (`ContactsCrudScreen.tsx`), palabra de activación fija `"Asistente"`, `TextToSpeech` con `UtteranceProgressListener`, dictado continuo (`SpeechRecognition`) y controles físicos de volumen (`2x Subir Volumen` detiene alarma de caída) |
| **Estado y versión** | MVP funcional verificado en hardware real (`Samsung Galaxy S24 Ultra`) · Versión `1.0.75` (`versionCode 10075`) |
| **Acceso global** | Cloudflare Quick Tunnel (`trycloudflare.com`, `--protocol http2 --edge-ip-version 4`) con fallback SSH a `localhost.run` (`npm run tunnel`) + fallback LAN `http://192.168.100.17:3000` |
| **Licencia** | `ISC` (declarada en `backend/package.json`) |

<a id="s0-2"></a>
### 0.2 Quick Start (≤ 5 comandos)

Ejecuta los siguientes comandos desde la raíz del repositorio para poner en marcha el backend, activar el túnel global HTTPS y levantar el frontend web o compilar el APK móvil:

```bash
# 0. Crear la base de datos en PostgreSQL (solo la primera vez)
psql -U postgres -c "CREATE DATABASE tesis_asistente;"

# 1. Configurar entorno, aplicar migraciones existentes y levantar servidor API Fastify (puerto 3000)
cd backend && npm install && cp .env.example .env
npx prisma migrate deploy && npm run prisma:seed && npm run dev
# (Usa `npx prisma migrate dev` solo al crear nuevas migraciones de esquema)

# 2. En otra terminal: Iniciar Túnel Global HTTPS (requiere backend/cloudflared.exe; fallback SSH a localhost.run)
cd backend && npm run tunnel

# 3. En otra terminal: Iniciar Frontend para pruebas en navegador Web (puerto 5173)
cd frontend && npm install && npm run dev

# 4. En otra terminal: Compilar nueva versión del APK Android y publicarla por OTA
#    (si el túnel cambió de subdominio, actualizar antes FALLBACK_GLOBAL_URL en frontend/src/config/api.ts;
#    build-apk.mjs inyecta backend/public/updates/active-tunnel-url.txt si existe y usa android-tools/)
cd frontend && npm run build:apk
```

> [!NOTE]
> El repositorio versiona ~145 MB (`144.82 MB`) de modelos IA embebidos en `frontend/android/app/src/main/assets/models/` (`yolov8l_seg.onnx`, `yolov8m_oiv7.onnx`, `efficientnet_lite2.tflite`). Ver detalles de configuración inicial (`backend/cloudflared.exe`, `android-tools/`, `local.properties`) en la [Sección 18](#s18).

> [!IMPORTANT]
> Los *Quick Tunnels* de Cloudflare generan un subdominio nuevo en cada reinicio (URL activa en `backend/public/updates/active-tunnel-url.txt`). Como los testers usan el APK fuera de la red Wi-Fi local, cada cambio de URL exige actualizar `FALLBACK_GLOBAL_URL` y recompilar el APK. El backend (`tsx watch`) recarga solo ante cambios de código y **no** requiere reinicio.

**Salida esperada tras levantar el backend (`npm run dev`):**
- Respuesta en `GET http://localhost:3000/health`:
  ```json
  {
    "status": "ok",
    "service": "tesis-asistente-backend",
    "timestamp": "2026-11-08T23:18:26.824Z"
  }
  ```

<a id="s0-3"></a>
### 0.3 Demo y capturas

El sistema cuenta con las siguientes pantallas e interacciones operativas implementadas en `frontend/src/pages/`:
- **Inicio de sesión y Registro accesible en 2 pasos** (`LoginScreen.tsx`, `RegisterStep1Screen.tsx` y `RegisterStep2EmergencyScreen.tsx`): autenticación real contra PostgreSQL + Argon2id + JWT (`sosApi.ts`), rechazo explícito `HTTP 401` (`GOOGLE_ACCOUNT_NO_PASSWORD`) si una cuenta de Google intenta entrar con contraseña, validadores estrictos (`frontend/utils/*` y `passwordValidator.ts` con `PASSWORD_MAX_LENGTH = 64` y detección de Bloq Mayús), dictado por voz por campo, cálculo automático de edad, y vías de alerta en Paso 2 (**Correo electrónico**: `Disponible`; **WhatsApp** y **SMS**: `Futura actualización`).
- **Escáner Visual en tiempo real** (`VisualScannerScreen.tsx`): flujo de cámara trasera en vivo (`<video>`) con recuperación automática de cámara, lectura automática inicial (`useLecturaAutomatica`), compresión `960 px` JPEG `0.85`, timeout `28000 ms`, modos **Leer texto** y **Describir objeto** compatibles con TalkBack, botones con estado **Leer / Pausar / Repetir**, captura mediante botón físico **Subir Volumen**, verificación proactiva de red y activación silenciosa de modo local offline (`LocalVisionEngine.kt` con ML Kit OCR + ONNX YOLOv8) anunciada por Toast hablado con pausa `1200 ms` al capturar sin red. Endpoints `/api/vision/ocr-scan` y `/api/vision/describe`.
- **Detección de Objetos / Guía peatonal** (`ObjectDetectionScreen.tsx`): captura **1 frame** (`384 px`, JPEG `0.52`) cada **`3.5 s`** (`CAPTURE_INTERVAL_MS = 3500`) enviado a `POST /api/vision/navigate` (`imagen_base64` e `imagenes_base64: [frame1]`, timeout `30000 ms`, `QUOTA_BACKOFF_MS = 6500 ms`), análisis cualitativo sin metros (`distancia_m: null`), cola **doble búfer TTS** (`runSpeechBatch`, `enqueueSpeechBatch`, `PHRASE_GAP_MS = 250 ms`) con interrupción inmediata ante `riesgo === 'ALTO'` o `DETENERSE` y frase de respaldo (`"Mantén precaución, actualizando vista."`). Inicio con **Subir Volumen** y parada con **Bajar Volumen**; se cancela al salir de la app o cambiar de página.
- **Despacho de Alerta SOS** (`SendingAlertScreen.tsx`, `AlertSentScreen.tsx`): secuencia sin eco acústico (habla aviso con micrófono apagado → pitido `880 Hz` + vibración `140 ms` → enciende micrófono con escucha continua `escucharContinuo` / `esComandoCancelar` de `services/voz.ts` y arranca cuenta regresiva real de `10 s`), botón rojo central ampliado (`w-72 h-72`), y despacho real por correo SMTP con dirección geocodificada vía Nominatim. Removido el botón flotante tipo píldora `SOS` en `AppLayout.tsx` (se conserva tarjeta principal en `HomeScreen.tsx` junto con el nuevo botón accesible **Tutorial**).
- **Panel Administrativo Full-Stack (`/admin/*`)**: vistas `ResumenScreen`, `AuditoriaScreen`, `ComentariosScreen`, `ErroresScreen`, `ErrorDetalleScreen` y `CuentaScreen` conectadas a PostgreSQL vía `adminApi.ts` y `/api/admin/*`, protegidas por guardia `soloAdmin` (`ADMIN` en BD + fallback `admin123@gmail.com` en `esAdmin.ts`), junto con `ComentarioForm.tsx` simplificado en Ajustes (`POST /api/comentarios` enviando `{ texto }`), telemetría fail-safe de sesiones en `core/backend/sesionBackend.ts` e historial por usuario con resumen hablado (`getTextoHistorial`) en `HistoryScreen.tsx`.
- **Auto-Actualizador OTA obligatorio** (`UpdateNotificationModal.tsx`): verifica `/api/app/latest-version`, descarga `AsistenteVisual.apk` mediante el `DownloadManager` nativo de Android y lanza el instalador del sistema. En APK nativo bloquea sin botón `X` hasta actualizar; en navegador web se omite salvo `?previewUpdateModal=1`.

> ⚠️ **Por completar:** Capturas de pantalla o video demostrativo alojados en `docs/media/` para visualización estática en GitHub. <!-- TODO(readme): Agregar capturas PNG/GIF de las pantallas principales en docs/media/ -->

<a id="s0-4"></a>
### 0.4 Estado y versión

- **Versión del APK y Frontend:** `1.0.75` (`frontend/package.json`, `frontend/src/version.ts`, `frontend/android/app/build.gradle` con `versionCode 10075` / `versionName "1.0.75"`, `backend/public/updates/version.json`, actualizado `2026-11-29`).
- **Versión del Backend:** `1.0.0` (`backend/package.json`).
- **Motor local embebido:** `mlkit-dual-bundled-v2` versión `7.0.0` (`bundled: true`, sin descarga post-instalación): ML Kit Text Recognition (`16.0.1`) + `YoloOnnxEngine.kt` (`yolov8l_seg.onnx` `87.87 MB` + `yolov8m_oiv7.onnx` `50.12 MB`) + respaldo ML Kit (`efficientnet_lite2.tflite` `6.83 MB`).
- **Estado de pruebas automatizadas (verificación `2026-11-29`):**
  - Backend (`npm test`, Vitest): **`37/37 passed`** en `5` archivos (`unit/admin-panel.test.ts` · `unit/schema-integrity.test.ts` · `unit/soft-delete.test.ts` · `unit/vision-pipeline.test.ts` · `integration/routes.test.ts`).
  - Frontend (`npm test` → `node ./scripts/run-vitest.mjs run`): **`9/9` suites / `76/76 passed` (`0 failed`)**, incluyendo `InertialFallDetector.test.ts` (**`8/8 passed`**), `lecturaPantalla.test.tsx` (`12/12`), `voz.test.ts` (`8/8`), `admin.test.tsx` (`14/14`), `voiceBirthDateParser.test.ts` (`11/11`), `VoiceIntentRouter.test.ts` (`7/7`), `HardwareControls.test.ts` (`6/6`), `passwordValidator.test.ts` (`6/6`) y `components.test.tsx` (`4/4`).

[↑ Volver al índice](#toc)

---

<a id="s1"></a>
## 1. Objetivos del sistema

Esta sección define la problemática abordada en la investigación, el objetivo general, los objetivos específicos medibles (SMART), las fronteras del sistema y los indicadores técnicos de éxito.

<a id="s1-1"></a>
### 1.1 Problema y contexto

Las personas con discapacidad visual enfrentan barreras severas para desplazarse de forma segura, identificar objetos cotidianos (envases, medicamentos, documentos impresos, billetes) y solicitar auxilio inmediato ante caídas accidentales o colisiones en entornos urbanos y domésticos. Las soluciones comerciales existentes suelen presentar tres limitaciones críticas:
1. **Dependencia absoluta de internet:** Cuando el usuario ingresa a zonas sin cobertura celular o sin red Wi-Fi, los lectores basados únicamente en APIs en la nube dejan de funcionar por completo.
2. **Fricción con lectores de pantalla nativos (TalkBack):** Muchas aplicaciones móviles de asistencia superponen su propia voz sobre los gestos de TalkBack o exigen tocar botones pequeños en pantalla para tomar fotografías, lo cual resulta inaccesible cuando el usuario no puede ver el encuadre.
3. **Ausencia de respuesta automática ante accidentes físicos:** La detección de caídas rara vez está integrada con el historial de navegación y la notificación geolocalizada inmediata a familiares.

<a id="s1-2"></a>
### 1.2 Objetivo general

Desarrollar e implementar un sistema móvil híbrido de asistencia visual y seguridad personal para personas con discapacidad visual que integre reconocimiento óptico de texto (OCR), descripción multimodal de objetos (VQA) con conmutación automática entre inteligencia artificial en la nube y modelos locales en el dispositivo, detección de obstáculos y despacho de alertas SOS ante caídas inerciales.

<a id="s1-3"></a>
### 1.3 Objetivos específicos (SMART)

| ID | Objetivo específico | Métrica / Criterio de cumplimiento | Evidencia en el repositorio |
| :--- | :--- | :--- | :--- |
| **OBJ-01** | Implementar un módulo de autenticación accesible y registro en dos pasos con soporte de dictado por voz, OAuth2 nativo de Google y persistencia de estado ante retrocesos de navegación. | 100% de campos con entrada por voz, cálculo automático de edad y 0 pérdida de datos entre Paso 1 y Paso 2. | `RegisterStep1Screen.tsx`, `RegisterStep2EmergencyScreen.tsx`, `NativeGoogleAuthPlugin.kt`, `auth.service.ts` |
| **OBJ-02** | Construir un motor de Escáner Visual (OCR y Descripción de Objetos) accionado por el botón físico de Subir Volumen con cadena de respaldo en la nube y conmutación automática a IA local sin internet, más una guía peatonal en tiempo real. | Conmutación proactiva sin envío de fotograma fallido (`checkInternetStatus`), cascada de 4 modelos cloud de alta cuota con timeouts diferenciados (`12000 ms` primario / `18000 ms` respaldos Gemini / `6000 ms` Gemma 4) y *circuit breaker* ante `429`, ejecución local 100% offline embebida (`mlkit-dual-bundled-v2`: ML Kit OCR + `YoloOnnxEngine` `yolov8l_seg` & `yolov8m_oiv7` + respaldo TFLite) y guía `/navigate` (`1 frame / 3.5 s`) con `indicaciones_secuenciales` (2 oraciones breves) y cola doble búfer TTS. | `VisualScannerScreen.tsx`, `ObjectDetectionScreen.tsx`, `gemini.service.ts`, `vision.service.ts`, `vision.schema.ts`, `LocalVisionEngine.kt`, `YoloOnnxEngine.kt`, `SpanishVisionDictionary.kt` |
| **OBJ-03** | Desarrollar un servicio nativo Android en primer plano (`ForegroundService`) para detección de caídas 24/7 mediante sensores inerciales y despacho de alertas SOS con ventana de cancelación de 10 segundos. | Detección calibrada al 95% rigor Apple Watch (2 patrones biomecánicos sin Patrón C + filtro `tau = 0.18 s` + fallback angular suavizado + asentamiento `500 ms` + inmovilidad `2200 ms` + aborto voluntario), alarma nativa (`STREAM_ALARM` 90%, `ToneGenerator`, TTS, `FullScreenIntent`, detención `2x Subir Volumen` o escucha continua `escucharContinuo` de *"Cancelar"*), ventana de $10\text{ s}$ y envío de correo SMTP con coordenadas GPS y dirección Nominatim. | `InertialFallForegroundService.kt`, `InertialFallDetector.ts`, `HardwareControlsPlugin.kt`, `SendingAlertScreen.tsx`, `services/voz.ts`, `sos.service.ts`, `mailer.service.ts` |
| **OBJ-04** | Garantizar la integridad referencial, trazabilidad de auditoría y política de borrado lógico (`soft-delete`) en una base de datos relacional PostgreSQL en Tercera Forma Normal (3FN). | 24 entidades normalizadas en Prisma, 0 borrados físicos en usuarios y contactos de emergencia (`eliminado_en`), y bitácora JSON en `logs_auditoria` más `sesiones_app`, `comentarios` y `registros_error`. | `backend/prisma/schema.prisma`, `soft-delete.test.ts`, `schema-integrity.test.ts`, `admin-panel.test.ts` |
| **OBJ-05** | Optimizar la experiencia de usuario para coexistir sin colisiones auditivas con Android TalkBack y proveer lectura fluida en español sin deletreo robótico de siglas. | Lectura automática unificada por pantalla (`useLecturaAutomatica.ts`, `textosPantalla.ts`), pausa automática de escucha al hablar (`VoiceEngine.ts`), etiquetas `sr-only` para Google Voice Access (`ContactsCrudScreen.tsx`), `UtteranceProgressListener` síncrono y normalizador fonético anti-deletreo en `HardwareControlsPlugin.kt`. | `VoiceEngine.ts`, `useLecturaAutomatica.ts`, `textosPantalla.ts`, `ContactsCrudScreen.tsx`, `HardwareControlsPlugin.kt`, `ToastContext.tsx` |

<a id="s1-4"></a>
### 1.4 Alcance (incluye / excluye)

El siguiente diagrama conceptual resume los dominios cubiertos por el sistema:

```mermaid
mindmap
  root(("tesis_asistente v1.0.75"))
    Accesibilidad y Voz
      Coexistencia con TalkBack y Voice Access
      Lectura automática por pantalla y Tutorial
      Dictado continuo y pausa de voz
      Botones de volumen Subir y Bajar
    Visión con IA Híbrida
      OCR Contextual de Texto
      Descripción de Objetos VQA
      Guía peatonal 1 frame 3.5s y TTS doble búfer
      Cascada Cloud 4 modelos con circuit breaker 429
      IA Local Embebida ONNX YOLOv8 + ML Kit
    Seguridad y Emergencias SOS
      Servicio nativo 24/7 rigor 95% Apple Watch
      Alarma STREAM_ALARM y 2x Subir Volumen
      Ventana de cancelación 10s y Cancelar continuo
      Correo SMTP con geocodificación Nominatim
    Persistencia y Gobernanza
      PostgreSQL 24 tablas 3FN y 2 migraciones
      Borrado lógico soft-delete
      Panel Admin Full-Stack en PostgreSQL
      Auto-actualización OTA obligatoria
```
*Leyenda: Mapa conceptual de los cuatro pilares funcionales implementados en la versión `1.0.75`.*

- **Incluye:**
  - Aplicación móvil Android (`com.tesis.asistente`) con componentes nativos en Kotlin (`HardwareControlsPlugin`, `NativeGoogleAuthPlugin`, `InertialFallForegroundService`, `LocalVisionEngine`, `YoloOnnxEngine`, `SpanishVisionDictionary`).
  - Backend RESTful con Fastify, validación con Zod, autenticación real PostgreSQL + Argon2id + JWT + Google ID Token, y persistencia en PostgreSQL (`24` tablas en 3FN).
  - Despacho real de alertas SOS exclusivo por **Correo Electrónico (SMTP / Nodemailer)** desde la cuenta SMTP configurada en `backend/.env` con geocodificación inversa OpenStreetMap Nominatim.
  - Panel Administrativo Full-Stack (`/admin/*`) conectado a PostgreSQL vía `adminApi.ts` y `/api/admin/*`, con guardia `soloAdmin` (`ADMIN` en BD + fallback `admin123@gmail.com` en `esAdmin.ts`), `ComentarioForm.tsx` (`POST /api/comentarios`), telemetría de sesiones (`POST /api/actividad/*`) y registro de errores (`POST /api/logs`).
  - Distribución y auto-actualización obligatoria de APK vía túnel global HTTPS (`--protocol http2 --edge-ip-version 4`) o red local (`build-apk.mjs` + `/api/app/latest-version`).
- **Excluye (Fuera del alcance de producción actual):**
  - Integración productiva con pasarelas pagadas de **WhatsApp Cloud API** y **SMS Gateway** (declaradas en `RegisterStep2EmergencyScreen.tsx` como *"Futura actualización"* y registradas en BD como `NO_IMPLEMENTADO_PROD`).
  - Despliegue en iOS / App Store (el puente nativo está especializado en Android, minSdk 24 – targetSdk 36).
  - Guía peatonal offline: la Detección de Objetos requiere internet (Gemini/Gemma cloud); el motor local embebido atiende el Escáner Visual (OCR + descripción de objetos).

<a id="s1-5"></a>
### 1.5 Supuestos, restricciones y dependencias

- **Supuestos:** El usuario dispone de un teléfono inteligente Android con cámara trasera funcional, altavoz/auriculares, sensores inerciales (acelerómetro y giroscopio) y motor de síntesis de voz de Google instalado.
- **Restricciones:**
  - El motor local embebido debe caber en el APK, iniciar rápido en RAM móvil y responder sin internet: se descartaron modelos generativos GGUF/VLM pesados (Gemma 3 12B/4B, Qwen3-VL-2B y SmolVLM2 GGUF) por latencia, consumo de memoria y fricción de descarga post-instalación, adoptando el motor dual embebido **`mlkit-dual-bundled-v2`** (`LocalVisionEngine.kt` + `YoloOnnxEngine.kt` con `yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` + Google ML Kit OCR/Labeling/Object Detection + `efficientnet_lite2.tflite`).
  - La capa cloud combina el nivel gratuito y cuotas Tier 1 de Google AI Studio (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`), protegida por cascada de 4 modelos, cooldown exclusivo en `HTTP 429` y ritmo de `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`) con `1` frame ligero (`384 px`, JPEG `0.52`) en guía peatonal.
  - El acceso global depende de un *Quick Tunnel* efímero: cada reinicio cambia la URL y obliga a recompilar el APK.
- **Dependencias externas:** API de Google AI Studio (`generativelanguage.googleapis.com`), Cloudflare Quick Tunnel / `localhost.run`, Google Play Services Auth, OpenStreetMap Nominatim y servidor SMTP.

<a id="s1-6"></a>
### 1.6 Indicadores de éxito (KPI)

| ID | Indicador | Fórmula | Meta | Valor actual verificado |
| :--- | :--- | :--- | :--- | :--- |
| **KPI-01** | Cobertura de casos de prueba automatizados | $\frac{\text{Tests exitosos}}{\text{Tests totales}} \times 100$ | $100\%$ | Backend $100\%$ (`37/37 passed` en `5` archivos) · Frontend $100\%$ (`76/76 passed` en `9/9` suites, incluyendo `InertialFallDetector.test.ts` `8/8`) |
| **KPI-02** | Continuidad operativa del Escáner Visual sin internet | Disponibilidad de lectura OCR y objetos en modo avión | $100\%$ | Conmutación inmediata al motor local embebido (`mlkit-dual-bundled-v2`, disponible desde la instalación sin descargas); tasa medida `[DATO REAL REQUERIDO]` |
| **KPI-03** | Cumplimiento de ventana de cancelación SOS | Rechazo de cancelaciones con $\Delta t > 10\text{ s}$ | $100\%$ | $100\%$ (`409 CANCEL_WINDOW_EXPIRED` verificado en tests) |
| **KPI-04** | Latencia de inferencia visual en la nube | Tiempo desde envío de frame hasta respuesta del backend | $\le 4.5\text{ s}$ | Inferencia Gemini $\approx 1.1\text{–}1.4\text{ s}$ (`gemini-3.1-flash-lite` / `gemini-3-flash-preview`); túnel con imagen ~90 KB: `1,208 ms` primer frame, `380–390 ms` siguientes (consola, `2026-11-12`). $P_{95}$ formal `[DATO REAL REQUERIDO]` |

[↑ Volver al índice](#toc)

---

<a id="s2"></a>
## 2. Público objetivo, actores y valor operativo

Esta sección identifica los actores que interactúan con el sistema, sus responsabilidades mediante una matriz RACI y las necesidades específicas de accesibilidad atendidas.

<a id="s2-1"></a>
### 2.1 Actores y matriz RACI

| Actor / Rol en BD | Código en `roles` | Descripción operativa |
| :--- | :--- | :--- |
| **Usuario con Discapacidad Visual** | `USUARIO_NO_VIDENTE` | Operador principal de la aplicación móvil; utiliza el escáner visual, el detector de obstáculos, los comandos de voz y el botón de pánico. |
| **Contacto de Emergencia / Familiar** | *(Entidad `ContactoEmergencia`)* | Persona de confianza registrada por el usuario que recibe las alertas SOS geolocalizadas por correo electrónico. |
| **Administrador del Sistema** | `ADMINISTRADOR` | Responsable de gestionar catálogos de objetos, versiones de modelos de IA, canales de notificación y auditoría. |
| **Servicio de IA / Sensores (Sistema)** | *(Automatizado)* | Subsistema autónomo que vigila caídas inerciales (`InertialFallForegroundService`) y gestiona la cascada de modelos de visión. |

#### Matriz RACI por actividad principal

| Actividad principal | Usuario No Vidente | Contacto de Emergencia | Administrador | Subsistema IA / Sensores |
| :--- | :---: | :---: | :---: | :---: |
| Registro de cuenta y configuración de voz | **A/R** | I | I | C |
| Captura y lectura en Escáner Visual (Subir Volumen) | **A/R** | — | I | **R** |
| Conmutación automática Cloud ↔ IA Local | I | — | C | **A/R** |
| Detección inercial de caída y disparo de pre-alerta | C | I | I | **A/R** |
| Cancelación de falsa alarma SOS ($\le 10\text{ s}$) | **A/R** | — | I | C |
| Recepción y atención de alerta SOS despachada | I | **A/R** | I | C |
| Publicación de nueva versión OTA (`build:apk`) | I | — | **A/R** | — |

*(R = Responsible, A = Accountable, C = Consulted, I = Informed)*

<a id="s2-2"></a>
### 2.2 Personas y necesidades

- **Persona 1 — Estudiante o adulto con ceguera total o baja visión severa:**
  - *Necesidades:* Leer hojas impresas, pantallas, envases de bebidas o cajas de medicamentos sin ayuda de terceros; saber qué objeto tiene enfrente (color, material, marca); no perder los datos escritos en formularios largos; que la app no hable encima de TalkBack al navegar por botones.
  - *Solución en el sistema:* Captura física con botón **Subir Volumen**, anuncios hablados exclusivos para notificaciones críticas (`ToastProvider`) y resultados de escaneo, y persistencia automática en `localStorage` durante el registro.
- **Persona 2 — Familiar o cuidador (Contacto de emergencia):**
  - *Necesidades:* Recibir un aviso inmediato y confiable con ubicación GPS exacta si su familiar sufre una caída brusca o activa una alerta de emergencia.

<a id="s2-3"></a>
### 2.3 Propuesta de valor e impacto

- **Cero dependencia de botones visuales para capturar:** El usuario no necesita buscar ni atinar a un botón en la pantalla táctil para fotografiar un texto u objeto; basta con presionar el botón físico lateral de **Subir Volumen**.
- **Operación continua con y sin internet:** Combina la capacidad descriptiva de **Google Gemini 3.1 Flash Lite** (con cascada de respaldo) en la nube con el motor local embebido **ONNX Runtime (YOLOv8l-seg + YOLOv8m-OIV7) + Google ML Kit** que funciona desde el primer arranque incluso en modo avión.
- **Protección activa en segundo plano:** El servicio nativo `InertialFallForegroundService` mantiene la vigilancia de caídas a nivel de sistema operativo Android aunque el usuario cambie de pantalla.

[↑ Volver al índice](#toc)

---

<a id="s3"></a>
## 3. Módulos funcionales

Esta sección presenta el mapa de módulos del sistema, sus dependencias internas y el detalle de cada subsistema funcional.

<a id="s3-1"></a>
### 3.1 Mapa de módulos

El siguiente diagrama ilustra las dependencias entre los módulos funcionales del frontend móvil, el puente nativo Android y los módulos del backend:

```mermaid
flowchart TB
    classDef ui fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef native fill:#ede9fe,stroke:#7c3aed,color:#0f172a;
    classDef api fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef db fill:#fef3c7,stroke:#d97706,color:#0f172a;

    subgraph Frontend["Aplicación Móvil (React 19 + Capacitor 8)"]
        M_IAM["MOD-01: Autenticación Real y Registro 2 Pasos"]:::ui
        M_SCAN["MOD-02: Escáner Visual (OCR + Objetos)"]:::ui
        M_NAV["MOD-03: Detección de Objetos / Guía peatonal"]:::ui
        M_SOS["MOD-04: Emergencias SOS y Contactos"]:::ui
        M_VOICE["MOD-05: Motor de Voz, Háptica y OTA"]:::ui
        M_ADM["MOD-06: Panel Admin (/admin/*, PostgreSQL)"]:::ui
    end

    subgraph AndroidBridge["Puente Nativo Android (Kotlin 2.3, targetSdk 36)"]
        N_HW["HardwareControlsPlugin (TTS, Red, APK, Voz)"]:::native
        N_VLM["LocalVisionEngine + YoloOnnxEngine (ONNX + ML Kit)"]:::native
        N_AUTH["NativeGoogleAuthPlugin (OAuth2 Nativo)"]:::native
        N_FALL["InertialFallForegroundService (Acelerómetro)"]:::native
    end

    subgraph Backend["Servidor API (Fastify 5 + Prisma 6)"]
        B_AUTH["/api/auth (AuthService)"]:::api
        B_CONT["/api/contacts (ContactsService)"]:::api
        B_VIS["/api/vision (VisionService + Gemini + navigate)"]:::api
        B_SOS["/api/sos (SosService + Nodemailer)"]:::api
        B_ADM["/api/admin, /actividad, /comentarios, /logs"]:::api
        B_AUD["AuditoriaRepository"]:::api
    end

    PG[("PostgreSQL (24 Tablas 3FN)")]:::db

    M_IAM --> N_AUTH
    M_IAM --> B_AUTH
    M_SCAN --> N_HW
    M_SCAN --> B_VIS
    M_NAV --> B_VIS
    M_NAV --> N_HW
    N_HW --> N_VLM
    M_SOS --> N_FALL
    M_SOS --> B_SOS
    M_SOS --> B_CONT
    M_VOICE --> N_HW
    M_ADM --> B_ADM
    B_AUTH --> PG
    B_CONT --> PG
    B_ADM --> PG
    B_VIS --> B_AUD
    B_SOS --> B_AUD
    B_AUD --> PG
```
*Leyenda: Interacción entre los módulos de interfaz de usuario (azul), plugins nativos Android (violeta), servicios REST del backend (verde) y base de datos relacional (ámbar).*

| ID | Módulo | Responsabilidad principal | Estado | RF relacionados |
| :--- | :--- | :--- | :--- | :--- |
| **MOD-01** | Identidad y Registro Accesible (`auth`) | Registro en 2 pasos, login real contra PostgreSQL (`sosApi.ts`), Google OAuth2 nativo, rechazo `GOOGLE_ACCOUNT_NO_PASSWORD` (`HTTP 401`), validadores estrictos (`frontend/utils/*` + `passwordValidator.ts` máx. 64 chars + Bloq Mayús), hash Argon2id y JWT. | 🟢 Implementado | `RF-01`, `RF-02`, `RF-03` |
| **MOD-02** | Escáner Visual Híbrido (`vision`) | Modos Leer texto / Describir objeto, botones Leer / Pausar / Repetir, botón Subir Volumen, OCR y VQA con cascada de 4 modelos cloud de alta cuota y fallback local embebido `mlkit-dual-bundled-v2` (ML Kit OCR + `YoloOnnxEngine.kt` `yolov8l_seg` & `yolov8m_oiv7` + respaldo ML Kit/`efficientnet_lite2.tflite`) sin internet. | 🟢 Implementado | `RF-04`, `RF-05`, `RF-06`, `RF-07` |
| **MOD-03** | Detección de Objetos / Guía peatonal (`GUIA_CAMINO`) | Guía continua en tiempo real con cascada cloud (`POST /api/vision/navigate`): captura 1 frame (`384 px`, JPEG `0.52`) cada `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`, timeout `30000 ms`), análisis cualitativo sin estimación de metros, `indicaciones_secuenciales` (2 oraciones breves) y cola doble búfer TTS (`PHRASE_GAP_MS = 250 ms`); Subir Volumen inicia, Bajar Volumen detiene. | 🟢 Implementado | `RF-08` |
| **MOD-04** | Emergencias SOS y Contactos (`sos`, `contacts`) | Contactos sincronizados con PostgreSQL (`GET/POST/PUT/DELETE /api/contacts`, borrado lógico, etiquetas `sr-only` para Google Voice Access en `ContactsCrudScreen.tsx`), detección inercial 24/7 calibrada al 95% Apple Watch (2 patrones biomecánicos sin Patrón C + aborto voluntario), alarma nativa `STREAM_ALARM` + `2x Subir Volumen`, escucha continua de *"Cancelar"* (`escucharContinuo`), ventana de 10 s y envío SMTP real + Nominatim. | 🟢 Implementado | `RF-09`, `RF-10`, `RF-11` |
| **MOD-05** | Voz, Accesibilidad y Actualización OTA | Motor TTS con normalización anti-deletreo, lectura automática de pantallas (`useLecturaAutomatica.ts` + `textosPantalla.ts`), pausa de escucha al hablar (`VoiceEngine.ts`), palabra de activación fija `"Asistente"`, `services/voz.ts` (`@capacitor-community/speech-recognition`), coexistencia con TalkBack, permisos de arranque (`requestStartupPermissions`), vibración háptica y actualización obligatoria de APK (`versionCode 10075`, sin `X` en APK nativo; omitido en web salvo `?previewUpdateModal=1`). | 🟢 Implementado | `RF-12`, `RF-13` |
| **MOD-06** | Panel Administrativo Full-Stack (`/admin/*`) | Vistas `ResumenScreen`, `AuditoriaScreen`, `ComentariosScreen`, `ErroresScreen`, `ErrorDetalleScreen` y `CuentaScreen` conectadas a PostgreSQL vía `adminApi.ts` (`/api/admin/*`), guardia `soloAdmin` (`ADMIN` en BD + fallback `admin123@gmail.com` en `esAdmin.ts`), `ComentarioForm.tsx` simplificado (`{ texto }`) en Ajustes (`POST /api/comentarios`), telemetría fail-safe de sesiones (`core/backend/sesionBackend.ts`) e historial hablado por usuario (`core/history/*`, `getTextoHistorial`). | 🟢 Implementado | — |

<a id="s3-2"></a>
### 3.2 Identidad, autenticación y autorización (IAM)

Implementado en `backend/src/modules/auth/`, `frontend/src/core/api/sosApi.ts`, `frontend/src/context/AppContext.tsx` y `frontend/src/pages/LoginScreen.tsx`, `RegisterStep1Screen.tsx`, `RegisterStep2EmergencyScreen.tsx`:
- **Autenticación real (sin login ficticio):** Todas las credenciales se validan contra PostgreSQL + Argon2id + JWT; las cuentas creadas con Google (`google_sub`, `password_hash = null`) que intentan iniciar sesión manualmente con correo y contraseña reciben `HTTP 401` con `code: 'GOOGLE_ACCOUNT_NO_PASSWORD'` indicando presionar «Continuar con Google».
- **Validadores estrictos:** `frontend/utils/` (`emailValidator.ts`, `nameValidator.ts`, `phoneValidator.ts`, `birthDateValidator.ts`, `relationshipValidator.ts`, `contactValidator.ts`, `primaryContact.ts`) y `frontend/src/core/utils/passwordValidator.ts` (`PASSWORD_MAX_LENGTH = 64`, rechazo de contraseñas solo con espacios, y detección de **Bloq Mayús** en `LoginScreen.tsx` y `RegisterStep1Screen.tsx`).
- **Registro transaccional:** Crea en una sola transacción Prisma (`prisma.$transaction`) el registro en `usuarios`, su perfil en `configuraciones_usuario` y opcionalmente sus `contactos_emergencia` iniciales, además de registrar el evento en `logs_auditoria`.
- **Autenticación dual:** Soporta correo + contraseña (verificada con **Argon2id**) y autenticación nativa con cuenta de Google (`google_sub`) mediante `NativeGoogleAuthPlugin.kt`.
- **Protección de rutas:** Decorador `app.authenticate` en Fastify (`@fastify/jwt`), `ProtectedRoute` en React Router v7 y guarda administrativa `AdminRoute` / `SoloUsuarioRoute` (`esAdmin.ts`) para `/admin/*`.

<a id="s3-3"></a>
### 3.3 Entidades maestras

Pobladas automáticamente mediante `backend/prisma/seed.ts` sobre el esquema PostgreSQL de **24 tablas en 3FN** (incluyendo usuario administrador `admin123@gmail.com` con `ADMIN_DEFAULT_PASSWORD`):
- **Roles (`roles`):** `USUARIO_NO_VIDENTE`, `ADMIN`.
- **Módulos de asistencia (`modulos_asistencia`):** `GUIA_CAMINO` (Guía de Camino Libre y Detección de Obstáculos), `ESCANER_VISUAL` (Escáner Visual Inteligente), `PRACTICA_VOZ` (Práctica y Comandos de Voz).
- **Tipos de conectividad (`tipos_conectividad`):** `OFFLINE_LOCAL`, `ONLINE_CLOUD`, `HIBRIDO`.
- **Niveles de riesgo (`niveles_riesgo`):** `BAJO` (prioridad 1), `MEDIO` (prioridad 2), `ALTO` (prioridad 3 - Inmediato).
- **Canales de notificación (`canales_notificacion`):** `CORREO` (`implementado_produccion: true` — canal activo con Nodemailer SMTP), `WHATSAPP` (`implementado_produccion: false` — fase piloto no habilitado), `SMS` (`implementado_produccion: false` — fase piloto no habilitado).
- **Tipos de alerta (`tipos_alerta`):** `COLISION_INMINENTE`, `CAIDA_DESNIVEL`, `OBSTACULO_ESTATICO`, `BOTON_PANICO`.
- **Catálogo de objetos (`categorias_objeto`, `objetos_catalogo`):** 3 categorías (`Personas y Seres Vivos`, `Vehículos y Transporte`, `Mobiliario Urbano y Estructuras`) con 10 objetos base mapeados (`persona`, `perro`, `bicicleta`, `automovil`, `motocicleta`, `poste`, `banco_parque`, `escalera`, `puerta`, `pared`).

<a id="s3-4"></a>
### 3.4 Procesamiento transaccional y flujo de negocio

- **Despacho SOS (`SosService.dispatch` en `sos.service.ts` / `sos.routes.ts`):** `POST /api/sos/dispatch` admite JWT o respaldo por `correo_usuario` + `contactos_respaldo` para garantizar despacho en emergencias aunque expire el token. Registra la alerta con coordenadas GPS (`latitud`, `longitud`, `precision_gps_m`) y telemetría inercial (`pico_aceleracion_g`, `pico_giroscopio_rad_s`), ejecuta envío real exclusivo por **Correo Electrónico (SMTP Nodemailer)** desde la cuenta SMTP configurada en `backend/.env` con geocodificación inversa **OpenStreetMap Nominatim** (calle/sector, cantón/ciudad, provincia, país), hora Ecuador y enlace Google Maps; WhatsApp y SMS permanecen como trazas `NO_IMPLEMENTADO_PROD`.
- **Cancelación SOS (`SosService.cancel` en `sos.routes.ts`):** Protegido con `app.authenticate`. Verifica propiedad de la alerta (anti-BOLA) y calcula $\Delta t = t_{\text{actual}} - t_{\text{creación}}$. Si $\Delta t \le 10000\text{ ms}$, cambia el estado a `CANCELADA`; si $\Delta t > 10000\text{ ms}$, rechaza con `409 Conflict` (`CANCEL_WINDOW_EXPIRED`).
- **Contactos de emergencia (`ContactsService`):** Sincronizados con PostgreSQL (`GET/POST/PUT/DELETE /api/contacts`). En `RegisterStep2EmergencyScreen.tsx`, las vías de alerta muestran **Correo electrónico** (`Disponible`), mientras **WhatsApp** y **SMS** muestran `Futura actualización`. En `ContactsCrudScreen.tsx`, los botones de editar y eliminar incorporan `aria-label`, `title` y `<span className="sr-only">` con el nombre del contacto (`Editar ...` / `Eliminar ...`) para compatibilidad con **Google Voice Access**. En la navegación global, se removió el botón flotante tipo píldora `SOS` en `AppLayout.tsx`, manteniendo la tarjeta principal en `HomeScreen.tsx`.

<a id="s3-5"></a>
### 3.5 Integraciones y componentes especializados

- **Google Gemini & Gemma 4 Vision API (`v1beta`):** Integrada en `backend/src/modules/vision/gemini.service.ts` mediante cabecera `x-goog-api-key`; cascada de **4 modelos cloud de alta cuota**: `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` (con `thinkingConfig: { thinkingLevel: 'MINIMAL' }` y `maxOutputTokens >= 380`) → `gemma-4-31b-it`, timeouts diferenciados (`12000 ms` primario, `18000 ms` respaldos Gemini, `6000 ms` Gemma 4), `1` reintento rápido tras `350 ms` en `503`, reporte de `latencyMs` y *circuit breaker* en memoria exclusivo para `HTTP 429` (detalle completo en la [Sección 7](#s7)).
- **IA local on-device embebida (`mlkit-dual-bundled-v2`, `version: "7.0.0"`, `bundled: true`):** Empaquetada directamente en el APK (`noCompress 'tflite', 'onnx'`) e invocada desde `HardwareControlsPlugin.kt` (`analyzeImageOffline`, `checkOrSyncLocalModel`) hacia `LocalVisionEngine.kt`:
  - **OCR local:** Google ML Kit Text Recognition (`com.google.mlkit:text-recognition:16.0.1`).
  - **Descripción de objetos local:** `YoloOnnxEngine.kt` (`com.microsoft.onnxruntime:onnxruntime-android:1.20.0`) ejecutando **`yolov8l_seg.onnx`** (`87.87 MB`, 80 clases COCO + máscaras `160x160`) y **`yolov8m_oiv7.onnx`** (`50.12 MB`, 601 clases Open Images V7), fusionados por IoU y completitud de objeto junto con `SpanishVisionDictionary.kt`; con respaldo de Google ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9` e `image-labeling-custom:17.0.3` con `efficientnet_lite2.tflite` de `6.83 MB`).
- **Túnel global (`backend/scripts/start-tunnel.mjs`):** Cloudflare Quick Tunnel configurado con `--protocol http2 --edge-ip-version 4` (ya no usa QUIC por defecto en Windows) con reintentos y fallback SSH a `localhost.run`; la URL activa se escribe en `backend/public/updates/active-tunnel-url.txt`.
- **Nodemailer SMTP + Nominatim (`mailer.service.ts`):** Despacho de alertas de emergencia por correo desde la cuenta SMTP configurada en `backend/.env` con geocodificación inversa OpenStreetMap Nominatim (timeout `2500 ms`), y modo de simulación seguro cuando no se configuran credenciales SMTP externas.

<a id="s3-6"></a>
### 3.6 Trazabilidad, auditoría y notificaciones

Cada operación crítica (registro de usuario, fallo de API en la nube, conmutación a modelo local, disparo de alerta SOS y cancelación) se registra en la tabla `logs_auditoria` con categoría, acción, comando de voz escuchado y un objeto JSON estructurado en `detalle_contexto`. En el frontend, `ToastContext.tsx` centraliza las notificaciones visuales y las verbaliza automáticamente mediante `globalVoiceEngine.speak()`.

<a id="s3-7"></a>
### 3.7 Módulos propios del dominio

- **Intérprete de Fechas Habladas (`voiceBirthDateParser.ts`):** Convierte expresiones dictadas por voz en español (p. ej. *"quince de mayo de mil novecientos noventa y ocho"* o *"04 08 2001"*) al formato estructurado `DD/MM/AAAA` y calcula la edad exacta del usuario.
- **Enrutador de Intenciones de Voz (`VoiceIntentRouter.ts`) y Lectura Automática (`useLecturaAutomatica.ts`):** Reconoce comandos naturales con palabra de activación fija `"Asistente"` (`PALABRA_ACTIVACION = 'Asistente'` en `VoiceEngine.ts`: *"Asistente, leer texto"*, *"Asistente, describir objeto"*, *"Asistente, emergencia"*), pausa automáticamente el micrófono al hablar (`beginSpeechPause` / `endSpeechPause`) y lee al entrar los resúmenes definidos en `textosPantalla.ts` en 7 pantallas de usuario.

[↑ Volver al índice](#toc)

---

<a id="s4"></a>
## 4. Estado del arte, estándares y justificación

Esta sección fundamenta teóricamente la solución propuesta, los estándares internacionales de ingeniería y accesibilidad adoptados, y la comparativa de decisiones técnicas.

<a id="s4-1"></a>
### 4.1 Marco teórico y conceptual

1. **Sistemas de Visión Artificial Asistiva (OCR + VQA):** La combinación de Reconocimiento Óptico de Caracteres (OCR) y Respuesta a Preguntas Visuales (*Visual Question Answering*, VQA) mediante modelos multimodales permite transformar escenas complejas en descripciones concisas adaptadas a personas ciegas, indicando primero la superficie u objeto portador antes de leer el texto impreso.
2. **Computación Híbrida Cloud-Edge para Accesibilidad Crítica:** Los modelos de lenguaje visual de gran escala en la nube ofrecen razonamiento semántico profundo, pero están sujetos a fallos de conectividad móvil. La arquitectura híbrida Cloud-Edge garantiza disponibilidad continua al delegar la inferencia a redes neuronales ligeras cuantizadas en el dispositivo (`INT8` / `Float16` en TensorFlow Lite) cuando la red falla.
3. **Cinemática de Detección de Caídas en Dispositivos Móviles:** El vector magnitud de aceleración triaxial $a_{\text{mag}} = \sqrt{a_x^2 + a_y^2 + a_z^2}$ permite identificar impactos libres seguidos de picos de desaceleración ($\ge 2.7\text{ G}$) y fases de inmovilidad post-impacto.

<a id="s4-2"></a>
### 4.2 Estándares y buenas prácticas aplicados

- **Accesibilidad Móvil y Web (WCAG 2.2 Nivel AA + Android Accessibility):** Áreas táctiles mínimas de $48 \times 48\text{ dp}$ (`touch-target`), alto contraste cromático, atributos `aria-label` y `aria-live="assertive"`, y detección activa de `AccessibilityManager.isTouchExplorationEnabled` para no interferir con TalkBack.
- **Seguridad en Aplicaciones (OWASP Top 10:2021 / OWASP API Security Top 10):** Hash de contraseñas con **Argon2id**, validación estricta de esquemas de entrada con **Zod**, prevención de *Broken Object Level Authorization* (BOLA) verificando `id_usuario` en cada operación sobre contactos y alertas, y aislamiento de claves API en variables de entorno del servidor.
- **Modelado Relacional Normalizado (3FN):** Separación de catálogos maestros, entidades transaccionales y bitácoras de auditoría sin redundancia de datos.

<a id="s4-3"></a>
### 4.3 Alternativas evaluadas

| Componente | Opción seleccionada | Alternativas descartadas | Motivo técnico de la selección |
| :--- | :--- | :--- | :--- |
| **Motor IA Local en el Teléfono** | **Motor dual embebido `mlkit-dual-bundled-v2` (`LocalVisionEngine.kt` + `YoloOnnxEngine.kt` con `yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` en `onnxruntime-android:1.20.0` + Google ML Kit OCR `16.0.1` y respaldo `object-detection` / `image-labeling` / `efficientnet_lite2.tflite`)** | Gemma 4 26B / 31B local (~16–20 GB); Gemma 3 12B / 4B GGUF (≈10 min por inferencia u `OutOfMemory`); Qwen3-VL-2B; SmolVLM2-500M GGUF (descarga post-instalación de ~545 MB y latencia VLM en CPU) | El motor dual embebido arranca listo desde el primer instante sin descargas externas (`bundled: true`): ML Kit Text Recognition ofrece OCR rápido en español y `YoloOnnxEngine` fusiona 80 clases COCO (con máscaras `160x160`) + 601 clases Open Images V7 por IoU y completitud en `SpanishVisionDictionary.kt`. |
| **Motor IA en la Nube** | **Cascada de 4 modelos cloud de alta cuota (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`) + circuit breaker en `429`** | Un único modelo sin respaldo; orden por "potencia" (Flash primero); Gemini Live | Los modelos *lite* y Gemma 4 de alta cuota evitan agotar RPM/RPD rápidamente. El *circuit breaker* aplica cooldown solo ante `HTTP 429` (`35 s` / `15 min`), mientras `503` ejecuta `1` reintento rápido tras `350 ms` antes de escalar; `gemma-4-26b-a4b-it` usa `thinkingLevel: 'MINIMAL'` y `maxOutputTokens >= 380`. |
| **Guía peatonal** | **Cascada cloud (`/api/vision/navigate`) con 1 frame (`384 px`, JPEG `0.52`) cada `3.5 s` + cola doble búfer TTS (`PHRASE_GAP_MS = 250 ms`)** | VLM local por frame; detección clásica (YOLO) sin razonamiento espacial; 2 frames cada 6 s o estimación de metros sin LiDAR | El envío de 1 frame cada `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`, timeout `30000 ms`) prioriza latencia baja y descripción cualitativa por sectores sin inventar distancias en metros (`distancia_m: null`), encadenando 2 oraciones breves (`indicaciones_secuenciales`) con interrupción inmediata en riesgo `ALTO` o `DETENERSE`. |
| **Disparador de Captura Visual** | **Botón físico `KEYCODE_VOLUME_UP` interceptado en `MainActivity.kt`** | Botón únicamente táctil en pantalla o comando de voz continuo | Una persona no vidente sostiene el teléfono apuntando al objeto; presionar el botón físico lateral de volumen es ergonómico, inmediato y no sufre falsos disparos por ruido ambiental. |
| **Framework Backend** | **Fastify `5.2.1` + TypeScript + Zod** | Express.js sin tipado estricto | Menor sobrecarga por petición, soporte nativo de esquemas y serialización rápida con límite de payload controlado (`10 MB` para imágenes Base64). |

<a id="s4-4"></a>
### 4.4 Justificación de decisiones clave

- **Verificación proactiva de conectividad antes de capturar (`checkInternetStatus` + `/api/vision/status`):** Evita que el usuario ciego tome una fotografía y deba esperar un timeout de red para recién enterarse de que no hay internet. La aplicación evalúa el estado de red al abrir el escáner y ante cambios de Wi-Fi/datos; si no hay red activa el modo local de forma silenciosa y anuncia por Toast hablado con pausa de $1.2\text{ s}$ al intentar capturar sin conexión.
- **Normalizador fonético anti-deletreo en Android TTS:** Los motores OCR suelen devolver textos de envases en MAYÚSCULAS (`"500 ML"`, `"UNEMI"`), lo que provoca que el sintetizador de voz de Android los deletree letra por letra como siglas. El preprocesador `normalizeTextForFluentSpeech` transforma secuencias en mayúsculas a minúsculas naturales y expande unidades (`ml` → `mililitros`, `gr` → `gramos`), logrando una lectura fluida.
- **Pipeline de guía con cola doble búfer TTS (`runSpeechBatch`, `enqueueSpeechBatch`):** En `ObjectDetectionScreen.tsx` cada ciclo (`CAPTURE_INTERVAL_MS = 3500`) captura **1 frame** (`384 px`, JPEG `0.52`) y lo envía como `imagen_base64` e `imagenes_base64: [frame1]` (timeout `30000 ms`, `QUOTA_BACKOFF_MS = 6500 ms`). El backend devuelve `indicaciones_secuenciales` (exactamente 2 oraciones breves con `maxOutputTokens: 550`, sin metros numéricos, respaldo `buildSequentialGuidance()` y parser JSON tolerante a preámbulos de Gemma 4). La cola doble búfer TTS (`PHRASE_GAP_MS = 250 ms`) interrumpe de inmediato ante `riesgo === 'ALTO'` o transición a `DETENERSE` y encadena sin silencios en el resto, con frase de respaldo offline/error transitorio (`"Mantén precaución, actualizando vista."`) sin abortar el bucle ante `AbortError`.
- **Pagar el tier de Google AI Studio no reduce la latencia:** El plan de pago solo eleva RPM/TPM/RPD. La latencia percibida = subida de red móvil + túnel Cloudflare + inferencia cloud + duración física del TTS. El pago sí eliminaría los rebotes 429 por cuota agotada (ver [7.10](#s7-10)).

[↑ Volver al índice](#toc)

---

<a id="s5"></a>
## 5. Pila tecnológica

Esta sección detalla todas las tecnologías, librerías y versiones exactas extraídas de `backend/package.json`, `frontend/package.json` y `frontend/android/app/build.gradle`.

<a id="s5-1"></a>
### 5.1 Frontend y Puente Nativo Android

| Tecnología | Versión exacta | Rol en el sistema | Justificación técnica | Licencia |
| :--- | :--- | :--- | :--- | :--- |
| **React** | `^19.3.1` | Librería de interfaz de usuario reactiva | Renderizado declarativo de vistas accesibles y manejo de estados de cámara y voz. | MIT |
| **TypeScript** | `~7.0.2` (FE) / `^5.7.3` (BE) | Tipado estático end-to-end | Prevención de errores en contratos de plugins nativos y respuestas de API. | Apache-2.0 |
| **Vite** | `^8.3.6` | Empaquetador y servidor de desarrollo | Compilación rápida del bundle web inyectado en el WebView de Capacitor. | MIT |
| **Tailwind CSS** | `^4.3.5` | Sistema de estilos utilitarios | Implementación de alto contraste y objetivos táctiles accesibles. | MIT |
| **Capacitor Core / Android** | `^8.6.0` | Puente híbrido Web ↔ Nativo Android | Permite invocar plugins Kotlin propios desde TypeScript manteniendo un solo código base UI. | MIT |
| **Capacitor Camera / Geolocation / Haptics / Motion** | `^8.2.6` / `^8.2.4` / `^8.0.2` / `^8.0.1` | Acceso a hardware móvil | Permisos de cámara en vivo, coordenadas GPS para SOS y vibración háptica. | MIT |
| **Kotlin Standard Library** | `2.3.20` (Kotlin Gradle Plugin `2.3.20`, AGP `8.13.0`) | Lenguaje nativo Android | Implementación de `MainActivity.kt`, `HardwareControlsPlugin.kt`, `NativeGoogleAuthPlugin.kt`, `InertialFallForegroundService.kt`, `LocalVisionEngine.kt`, `YoloOnnxEngine.kt` y `SpanishVisionDictionary.kt`. | Apache-2.0 |
| **Android SDK** | `minSdk 24` · `compileSdk/targetSdk 36` | Plataforma objetivo | Definido en `frontend/android/variables.gradle` con `JavaVersion.VERSION_21` (`jvmTarget = '21'`) y `noCompress 'tflite', 'onnx'`. | Apache-2.0 |
| **ONNX Runtime Android** | `com.microsoft.onnxruntime:onnxruntime-android:1.20.0` | Motor de inferencia local embebido | Ejecuta `yolov8l_seg.onnx` (`87.87 MB`, 80 clases COCO + máscaras `160x160`) y `yolov8m_oiv7.onnx` (`50.12 MB`, 601 clases Open Images V7) en `YoloOnnxEngine.kt`. | MIT |
| **Google ML Kit Vision** | `text-recognition:16.0.1` · `object-detection:17.0.2` · `image-labeling:17.0.9` · `image-labeling-custom:17.0.3` | OCR offline y respaldo de etiquetado | Lectura de texto local en el Escáner Visual y respaldo de detección/clasificación con `efficientnet_lite2.tflite` (`6.83 MB`). | Términos Google ML Kit |
| **Speech Recognition** | `@capacitor-community/speech-recognition` (`services/voz.ts`) | Dictado por voz | Captura de dictado por voz en español para formularios y comandos sin depender exclusivamente del teclado. | MIT |
| **kotlinx-coroutines-android** | `1.9.0` | Concurrencia nativa | Orquestación asíncrona de inferencia local ONNX/ML Kit y callbacks hacia el puente Capacitor. | Apache-2.0 |
| **Google Play Services Auth** | `21.3.0` | Autenticación OAuth2 nativa | Selección nativa de cuenta Google en Android sin redirecciones de navegador rotas. | Propietaria Google |

<a id="s5-2"></a>
### 5.2 Backend API

| Tecnología | Versión exacta | Rol en el sistema | Justificación técnica | Licencia |
| :--- | :--- | :--- | :--- | :--- |
| **Node.js** | $\ge 20\text{ LTS}$ | Entorno de ejecución JS/TS en servidor | Soporte nativo de `fetch`, `AbortController` y alto rendimiento en I/O asíncrono. | MIT |
| **Fastify** | `^5.2.1` | Servidor HTTP REST | Baja latencia, validación integrada y soporte de payloads Base64 de hasta 10 MB. | MIT |
| **`@fastify/jwt`** | `^10.2.7` | Autenticación basada en tokens JWT | Firma y verificación sin estado de sesiones de usuario (`expiresIn: 7d`). | MIT |
| **`@fastify/cors` / `@fastify/static`** | `^10.0.2` / `^10.1.10` | Seguridad CORS y servidor de archivos OTA | Distribución directa del binario `AsistenteVisual.apk` y `version.json` en `/public/updates/`. | MIT |
| **Zod** | `^3.24.2` | Validación de esquemas y variables de entorno | Validación determinista de DTOs de entrada y configuración `.env`. | MIT |
| **Argon2** | `^0.41.1` | Hash criptográfico de contraseñas | Algoritmo ganador de PHC resistente a ataques por GPU/ASIC. | MIT |
| **Nodemailer** | `^10.4.0` | Cliente SMTP para alertas SOS | Envío de correos de emergencia con coordenadas GPS y plantilla HTML accesible. | MIT-0 |

<a id="s5-3"></a>
### 5.3 Persistencia y caché

| Tecnología | Versión exacta | Rol en el sistema | Justificación técnica | Licencia |
| :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL** | $\ge 15$ | Motor de base de datos relacional | Integridad transaccional ACID, soporte de tipos `BigInt`, `Decimal(10,8)` para GPS y `Json` para auditoría. | PostgreSQL License |
| **Prisma ORM** | `^6.4.1` | ORM tipado y gestor de migraciones | Sincronización declarativa del esquema de 24 tablas (`schema.prisma`) y consultas seguras contra inyección SQL. | Apache-2.0 |
| **`localStorage` (WebView Android)** | Nativo W3C | Persistencia local en cliente móvil | Respaldo instantáneo de formularios de registro (`asistente_step1_data`, `asistente_step2_data`), sesión JWT y preferencias de voz. | Estándar W3C |

<a id="s5-4"></a>
### 5.4 IA / ML (Nube y Local On-Device)

| Tecnología / Modelo | Versión / Artefacto | Modo | Rol en el sistema | Licencia |
| :--- | :--- | :--- | :--- | :--- |
| **Google Gemini 3.1 Flash Lite** | `gemini-3.1-flash-lite` (`v1beta`) | Cloud API (Principal) | OCR contextual, descripción de objetos y guía peatonal JSON (`/navigate`); timeout `12000 ms` + 1 reintento `350 ms` en `503` y `latencyMs` reportado. | Términos Google AI Studio |
| **Cadena de Respaldo Cloud (4 modelos alta cuota)** | `gemini-3.5-flash-lite` (`18000 ms`) → `gemma-4-26b-a4b-it` (`6000 ms`, `thinkingLevel: 'MINIMAL'`, `maxOutputTokens >= 380`) → `gemma-4-31b-it` (`6000 ms`) | Cloud API (Fallback) | Rotación automática ante `429`, `503`, timeouts o errores de red, con cooldown exclusivo en `429` y parser JSON tolerante a preámbulos de Gemma 4. | Términos Google AI Studio |
| **Motor Dual Embebido (`mlkit-dual-bundled-v2`)** | `yolov8l_seg.onnx` (`87.87 MB`, 80 clases COCO + máscaras `160x160`) + `yolov8m_oiv7.onnx` (`50.12 MB`, 601 clases Open Images V7) + `text-recognition:16.0.1` + respaldo ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9`, `efficientnet_lite2.tflite` `6.83 MB`) · `version: "7.0.0"`, `bundled: true` | Local On-Device (embebido en `assets/models/` del APK) | OCR offline y descripción de objetos sin internet en el Escáner Visual, fusionando detecciones por IoU y completitud de objeto en `LocalVisionEngine.kt` + `SpanishVisionDictionary.kt`. | MIT / AGPL-3.0 (Ultralytics YOLOv8) / Apache-2.0 (ONNX Runtime, EfficientNet) / Términos Google ML Kit |

<a id="s5-5"></a>
### 5.5 Infraestructura y DevOps

- **Compilador y Empaquetador OTA (`frontend/scripts/build-apk.mjs`):** Script automatizado en Node.js que incrementa la versión semántica en `frontend/package.json` y `frontend/src/version.ts`, sincroniza `frontend/android/app/build.gradle` (`versionCode = maj*10000 + min*100 + pat`, actualmente `10075`, y `versionName "1.0.75"`), compila el bundle de producción con Vite, sincroniza assets con Capacitor (`npx cap sync android`), invoca Gradle (`gradlew.bat assembleDebug`) con **Java 21** (`JavaVersion.VERSION_21`, `jvmTarget = '21'`) y publica el binario resultante en `backend/public/updates/AsistenteVisual.apk` actualizando `version.json`.
- **Android SDK & OpenJDK 21 (`android-tools/`):** Entorno autónomo de compilación Android con **Java 21** (excluido de Git en `.gitignore` para preservar el límite de tamaño del repositorio).
- **Túnel global HTTPS (`backend/scripts/start-tunnel.mjs`, `npm run tunnel`):** Cloudflare Quick Tunnel (`trycloudflare.com`, `--protocol http2 --edge-ip-version 4` para evitar bloqueos de QUIC en Windows) con reintentos y fallback automático SSH/TLS a `localhost.run`; persiste la URL activa en `backend/public/updates/active-tunnel-url.txt`.

<a id="s5-6"></a>
### 5.6 Herramientas de desarrollo y calidad

- **Vitest:** `^3.0.7` en Backend y `^5.1.0` en Frontend para ejecución de pruebas unitarias y de integración.
- **React Testing Library + JSDOM:** `^16.3.3` / `^31.0.0` para pruebas de componentes de interfaz.
- **Oxlint:** `^1.90.0` para análisis estático ultrarrápido en el frontend.
- **TSX:** `^4.19.3` para ejecución directa y recarga en vivo (`tsx watch`) de TypeScript en el backend.

<a id="s5-7"></a>
### 5.7 Dependencias críticas y licencias

Todas las dependencias de producción en `backend/package.json` y `frontend/package.json` utilizan licencias permisivas (**MIT**, **Apache-2.0**, **ISC**, **BSD**), excepto los binarios de Google Play Services y Google ML Kit en Android que se rigen por los términos estándar de distribución de aplicaciones Android de Google, y los modelos embebidos ONNX/TFLite (ver [7.11](#s7-11)).

[↑ Volver al índice](#toc)

---

<a id="s6"></a>
## 6. Arquitectura de software y topología

Esta sección documenta la arquitectura del sistema utilizando el modelo **C4 (Contexto, Contenedores y Componentes)**, el registro resumido de decisiones de arquitectura (ADR), la estructura real del repositorio y la topología de despliegue físico.

<a id="s6-1"></a>
### 6.1 Visión y principios

El sistema aplica una **Arquitectura Limpia en Capas (Rutas → Servicios → Repositorios / Adaptadores)** en el backend y una **Arquitectura Híbrida Orientada a Eventos de Hardware y Voz** en el cliente móvil, guiada por cinco principios:
1. **Separación de responsabilidades (SRP):** Cada módulo (`auth`, `contacts`, `vision`, `sos`, `actividad`, `admin`, `comentarios`, `registros`) encapsula su esquema de validación Zod (`*.schema.ts`), su lógica de dominio (`*.service.ts`), su controlador HTTP (`*.routes.ts`) y su acceso a datos (`repositories/*.repository.ts`).
2. **Resiliencia Offline-First en Visión:** La falta de internet nunca bloquea la función principal del escáner visual; el sistema degrada elegantemente desde la nube hacia el motor neuronal local del teléfono.
3. **Autoridad del Servidor:** Toda validación de negocio (ventana de 10 segundos para cancelar SOS, propiedad de contactos, unicidad de correo y teléfono) se verifica obligatoriamente en el servidor.
4. **No destructividad de datos (`Soft-Delete`):** Ningún usuario ni contacto de emergencia se elimina físicamente con `DELETE`; se marca con fecha en `eliminado_en` y `activo = false` para preservar el historial forense de alertas.
5. **Accesibilidad Unificada Compatible con TalkBack y Voice Access:** El motor de voz respeta la exploración táctil de TalkBack (`onFocus` silencioso), ejecuta lectura automática ordenada al ingresar a cada pantalla (`useLecturaAutomatica.ts` + `textosPantalla.ts`), pausa automáticamente el micrófono mientras la app habla (`VoiceEngine.ts`) y expone etiquetas `sr-only` en botones de icono (`ContactsCrudScreen.tsx`).

<a id="s6-2"></a>
### 6.2 Contexto del sistema (C4-1)

El siguiente diagrama C4 de Nivel 1 muestra cómo interactúan los actores humanos y los sistemas externos con la plataforma `tesis_asistente`:

```mermaid
flowchart LR
    classDef person fill:#e2e8f0,stroke:#334155,color:#0f172a;
    classDef system fill:#dbeafe,stroke:#2563eb,color:#0f172a;
    classDef external fill:#f1f5f9,stroke:#64748b,stroke-dasharray:5 5,color:#0f172a;

    U(["Persona con Discapacidad Visual"]):::person
    C(["Contacto de Emergencia (Familiar)"]):::person

    SYS["Sistema Asistente Visual y SOS (App Android + Backend API)"]:::system

    GEMINI["Google Gemini Vision API (v1beta Cloud)"]:::external
    TUNNEL["Cloudflare Quick Tunnel / localhost.run (HTTPS público)"]:::external
    GOAUTH["Google OAuth2 / Play Services"]:::external
    SMTP["Servidor de Correo SMTP"]:::external

    U -->|"Subir/Bajar Volumen / Comandos de voz / Táctil"| SYS
    SYS -->|"Retroalimentación por Voz TTS + Vibración Háptica"| U
    SYS -->|"Tráfico APK → backend vía túnel HTTPS"| TUNNEL
    SYS -->|"POST /v1beta/models/*:generateContent (HTTPS)"| GEMINI
    SYS -->|"Verifica ID Token OAuth2"| GOAUTH
    SYS -->|"Despacha alerta SOS con mapa GPS (SMTP)"| SMTP
    SMTP -->|"Entrega correo de emergencia"| C
```
*Leyenda: Diagrama de contexto (C4-1). Las líneas punteadas representan servicios externos consumidos cuando existe conexión a internet.*

<a id="s6-3"></a>
### 6.3 Contenedores y capas (C4-2)

El siguiente diagrama C4 de Nivel 2 detalla los contenedores de ejecución que conforman la solución:

```mermaid
flowchart TB
    classDef ui fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef native fill:#ede9fe,stroke:#7c3aed,color:#0f172a;
    classDef api fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef db fill:#fef3c7,stroke:#d97706,color:#0f172a;
    classDef ext fill:#f1f5f9,stroke:#64748b,stroke-dasharray:5 5,color:#0f172a;

    subgraph DispositivoAndroid["Dispositivo Móvil Android (APK v1.0.75)"]
        WEBVIEW["SPA React 19 + Vite (Capacitor WebView)"]:::ui
        KOTLIN_BRIDGE["Plugins Kotlin (HardwareControls + GoogleAuth + FallService)"]:::native
        MLKIT_LOCAL["LocalVisionEngine: YoloOnnxEngine (yolov8l_seg + yolov8m_oiv7) + ML Kit OCR/Respaldo"]:::native
        LOCAL_STORE[("localStorage (Sesión + Historial por usuario + Paso 1/2 Registro)")]:::db
    end

    TUNNEL_EDGE["Cloudflare Quick Tunnel (HTTP/2 IPv4) / fallback localhost.run"]:::ext

    subgraph ServidorBackend["Servidor Backend Node.js"]
        FASTIFY["API REST Fastify 5.2 (Puerto 3000)"]:::api
        OTA_STATIC["Servidor Estático (/public/updates/AsistenteVisual.apk + version.json)"]:::api
        LOCAL_MODELS_DIR["Metadatos de modelos (src/modules/vision/models/model-manifest.json)"]:::native
        POSTGRES[("PostgreSQL 15+ (Esquema 3FN - 24 Tablas)")]:::db
    end

    GEMINI_CLOUD["Google AI Studio v1beta (Cascada 4 modelos alta cuota + circuit breaker)"]:::ext
    SMTP_SRV["Servidor SMTP (Nodemailer + Nominatim)"]:::ext

    WEBVIEW <-->|"Capacitor Bridge"| KOTLIN_BRIDGE
    KOTLIN_BRIDGE -->|"Inferencia offline embebida (CPU/NNAPI)"| MLKIT_LOCAL
    WEBVIEW <-->|"Persistencia instantánea"| LOCAL_STORE
    WEBVIEW -->|"JSON / HTTPS (fallback LAN :3000)"| TUNNEL_EDGE
    TUNNEL_EDGE --> FASTIFY
    KOTLIN_BRIDGE -->|"DownloadManager APK"| OTA_STATIC
    FASTIFY -->|"Prisma Client"| POSTGRES
    FASTIFY -->|"GET /api/vision/local-model-info"| LOCAL_MODELS_DIR
    FASTIFY -->|"HTTPS x-goog-api-key"| GEMINI_CLOUD
    FASTIFY -->|"Envío correo SOS"| SMTP_SRV
```
*Leyenda: Diagrama de contenedores (C4-2) mostrando la partición entre el dispositivo Android del usuario y el servidor backend.*

<a id="s6-4"></a>
### 6.4 Componentes (C4-3)

El siguiente diagrama C4 de Nivel 3 muestra la descomposición interna de componentes del Backend Fastify y su interacción con los repositorios de datos:

```mermaid
flowchart LR
    classDef ctrl fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef svc fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef repo fill:#fef3c7,stroke:#d97706,color:#0f172a;
    classDef ia fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    subgraph Rutas["Capa de Transporte (Fastify Routes + Zod)"]
        R_AUTH["auth.routes.ts"]:::ctrl
        R_CONT["contacts.routes.ts"]:::ctrl
        R_VIS["vision.routes.ts"]:::ctrl
        R_SOS["sos.routes.ts"]:::ctrl
        R_ADM["admin.routes.ts / actividad / comentarios / registros"]:::ctrl
    end

    subgraph Servicios["Capa de Dominio (Services)"]
        S_AUTH["AuthService"]:::svc
        S_CONT["ContactsService"]:::svc
        S_VIS["VisionService"]:::svc
        S_SOS["SosService"]:::svc
        S_ADM["AdminService / Actividad / Comentarios / Registros"]:::svc
        S_GEM["GeminiService (Cascada 4 Modelos + Circuit Breaker)"]:::ia
        S_LOC["LocalVisionService (GET /api/vision/local-model-info)"]:::ia
        S_MAIL["MailerService (Nodemailer + Nominatim)"]:::svc
    end

    subgraph Repositorios["Capa de Persistencia (Repositories)"]
        RP_USR["UsuarioRepository"]:::repo
        RP_CNT["ContactoRepository"]:::repo
        RP_ALR["AlertaRepository"]:::repo
        RP_AUD["AuditoriaRepository"]:::repo
        RP_LOG["config/logs.ts (LOG_DIR 14d + registros_error 5xx)"]:::repo
    end

    R_AUTH --> S_AUTH
    R_CONT --> S_CONT
    R_VIS --> S_VIS
    R_SOS --> S_SOS
    R_ADM --> S_ADM

    S_AUTH --> RP_USR
    S_AUTH --> RP_AUD
    S_CONT --> RP_CNT
    S_CONT --> RP_AUD
    S_VIS --> S_GEM
    S_VIS --> S_LOC
    S_VIS --> RP_AUD
    S_SOS --> RP_ALR
    S_SOS --> RP_CNT
    S_SOS --> S_MAIL
    S_SOS --> RP_AUD
    S_ADM --> RP_AUD
    S_ADM --> RP_LOG
```
*Leyenda: Arquitectura interna de componentes del backend (C4-3).*

<a id="s6-5"></a>
### 6.5 Patrones y decisiones (ADR)

Las decisiones arquitectónicas principales (detalladas en el [Anexo B](#sB)) son:
- **ADR-001:** Arquitectura de visión híbrida (Cascada Gemini/Gemma Cloud + Motor Dual embebido `mlkit-dual-bundled-v2`: ONNX YOLOv8 + Google ML Kit sin descarga post-instalación).
- **ADR-002:** Política estricta de borrado lógico (`soft-delete`) mediante `eliminado_en` y `activo = false` en `usuarios` y `contactos_emergencia`.
- **ADR-003:** Intercepción nativa del botón físico `KEYCODE_VOLUME_UP` con deduplicación de eventos (`350 ms`) y sincronización de voz mediante `UtteranceProgressListener`.
- **ADR-004:** Mecanismo de distribución y auto-actualización OTA obligatoria servida desde `/public/updates/AsistenteVisual.apk` (bloquea sin `X` en APK nativo; omitido en web salvo `?previewUpdateModal=1`).
- **ADR-005:** Motor de IA local embebido `mlkit-dual-bundled-v2` (`LocalVisionEngine.kt` + `YoloOnnxEngine.kt` con `yolov8l_seg.onnx` `87.87 MB` y `yolov8m_oiv7.onnx` `50.12 MB` en `onnxruntime-android:1.20.0` + ML Kit OCR `16.0.1` y respaldo `efficientnet_lite2.tflite` `6.83 MB`).
- **ADR-006:** Guía peatonal (Detección de Objetos) en cascada cloud (`/api/vision/navigate`) con 1 frame (`384 px`, JPEG `0.52`) cada `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`), sin estimación de metros (`distancia_m: null`), `indicaciones_secuenciales` y cola doble búfer TTS (`PHRASE_GAP_MS = 250 ms`).
- **ADR-007:** Cascada de 4 modelos cloud de alta cuota (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`), timeouts diferenciados (`12000`/`18000`/`6000 ms`), 1 reintento rápido en `503` y *circuit breaker* exclusivo en `429`.
- **ADR-008:** Acceso global mediante Cloudflare Quick Tunnel (`--protocol http2 --edge-ip-version 4`) con fallback `localhost.run` y fallback LAN (`192.168.100.17:3000`) en el cliente.
- **ADR-009:** Panel Administrativo Full-Stack (`/api/admin/*`) en PostgreSQL (`sesiones_app`, `comentarios`, `registros_error`), guardia `soloAdmin` (`ADMIN` en BD + `admin123@gmail.com`) y logging saneado con retención de 14 días (`config/logs.ts` + `sanear.ts`).

<a id="s6-6"></a>
### 6.6 Estructura del repositorio

```text
tesis_asistente/
├── backend/                                  # Servidor API Fastify + Prisma + PostgreSQL
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20261115001256_init/migration.sql        # Migración inicial Prisma (21 tablas 3FN)
│   │   │   └── 20261117040710_panel_admin/              # Migración panel admin (+3 tablas = 24) + down.sql
│   │   ├── pruebas/
│   │   │   └── poblar-panel-admin.ts         # Script datos prueba panel admin (prueba:panel-admin)
│   │   ├── schema.prisma                     # Esquema relacional 3FN (24 tablas)
│   │   └── seed.ts                           # Datos semilla (roles, riesgos, módulos, admin123@gmail.com)
│   ├── public/
│   │   └── updates/                          # AsistenteVisual.apk, version.json y active-tunnel-url.txt
│   ├── scripts/
│   │   └── start-tunnel.mjs                  # Cloudflare Quick Tunnel (--protocol http2 --edge-ip-version 4) + fallback localhost.run
│   ├── src/
│   │   ├── config/                           # env.ts, prisma.ts, database.ts, httpErrors.ts y logs.ts (LOG_DIR 14d)
│   │   ├── modules/
│   │   │   ├── actividad/                    # Telemetría de sesiones (/api/actividad/sesion/*, /evento)
│   │   │   ├── admin/                        # Panel admin (/api/admin/* con guardia soloAdmin)
│   │   │   ├── auth/                         # Registro, Login (Argon2id/Google/GOOGLE_ACCOUNT_NO_PASSWORD) y perfil JWT
│   │   │   ├── comentarios/                  # Feedback de usuarios (POST /api/comentarios)
│   │   │   ├── contacts/                     # CRUD de contactos de emergencia (soft-delete)
│   │   │   ├── registros/                    # Ingesta de errores cliente/app (POST /api/logs)
│   │   │   ├── sos/                          # Despacho (JWT o respaldo correo), ventana 10s, mailer.service.ts (SMTP + Nominatim)
│   │   │   └── vision/                       # OCR/VQA, /navigate, /local-model-info, GeminiService (4 modelos), LocalVisionService
│   │   ├── repositories/                     # Acceso a datos encapsulado por agregado
│   │   ├── utils/                            # sanear.ts (enmascaramiento PII/tokens) y zonaHoraria.ts
│   │   ├── app.ts                            # Construcción de instancia Fastify y plugins
│   │   └── server.ts                         # Punto de entrada HTTP (0.0.0.0:3000)
│   └── test/                                 # 5 archivos de prueba (incl. unit/admin-panel.test.ts) = 37/37 passed
├── frontend/                                 # Aplicación React 19 + Vite + Capacitor 8
│   ├── android/                              # Proyecto nativo Android (Kotlin 2.3, Java 21, minSdk 24, compileSdk/targetSdk 36)
│   │   └── app/src/main/
│   │       ├── assets/models/                # yolov8l_seg.onnx, yolov8m_oiv7.onnx, *_labels.txt, efficientnet_lite2.tflite
│   │       └── java/com/tesis/asistente/
│   │           ├── MainActivity.kt               # Intercepción de botones de volumen y estado TalkBack
│   │           ├── HardwareControlsPlugin.kt     # TTS anti-deletreo, red, permisos de arranque, instalador APK, puente visión local
│   │           ├── LocalVisionEngine.kt          # Orquestador ML Kit OCR + YoloOnnxEngine + respaldo ML Kit/TFLite
│   │           ├── YoloOnnxEngine.kt             # Motor ONNX Runtime (yolov8l_seg + yolov8m_oiv7, fusión IoU y completitud)
│   │           ├── SpanishVisionDictionary.kt    # Traducción y formateo natural al español de clases COCO/OIV7/ML Kit
│   │           ├── NativeGoogleAuthPlugin.kt     # Inicio de sesión nativo con Google Play Services
│   │           └── InertialFallForegroundService.kt # Servicio 24/7 caídas (95% Apple Watch, 2 patrones + alarma STREAM_ALARM + 2x Vol+ + FullScreenIntent)
│   ├── scripts/
│   │   ├── build-apk.mjs                     # Compilación y sincronización versionCode 10075 / versionName "1.0.75"
│   │   └── run-vitest.mjs                    # Wrapper Vitest que resuelve bloqueo de entorno Vite (TD-TEST-01)
│   ├── utils/                                # Validadores estrictos (email, name, phone, birthDate, relationship, contact, primaryContact)
│   └── src/
│       ├── components/                       # AppLayout, barra inferior, UpdateNotificationModal.tsx, ComentarioForm.tsx, admin/
│       ├── config/                           # api.ts: FALLBACK_GLOBAL_URL (túnel), FALLBACK_LAN_URL (192.168.100.17:3000)
│       ├── context/                          # Estado global AppContext (auth real) y notificaciones ToastContext
│       ├── core/                             # api/ (sosApi.ts, adminApi.ts), backend/ (sesionBackend.ts), history/, motores voz (useLecturaAutomatica, textosPantalla)/caídas
│       ├── pages/                            # 18 rutas (Auth, SOS, 7 usuario + subdirectorio admin/ conectado a PostgreSQL)
│       ├── services/                         # voz.ts (@capacitor-community/speech-recognition + escucharContinuo)
│       └── test/                             # 9 suites / 76 casos (76/76 passed, 0 failed)
└── README.md                                 # Documentación técnica maestra del sistema
```

<a id="s6-7"></a>
### 6.7 Topología de despliegue

```mermaid
flowchart LR
    classDef mobile fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef host fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef cloud fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    subgraph WLAN["Red Local Wi-Fi (fallback LAN 192.168.100.17:3000)"]
        subgraph ServerNode["Nodo Servidor: Host Backend (192.168.100.17:3000)"]
            API_NODE["Proceso Node.js + Fastify (tsx watch)"]:::host
            DB_NODE[("PostgreSQL :5432")]:::host
            CF_AGENT["cloudflared / ssh localhost.run (start-tunnel.mjs)"]:::host
            API_NODE --> DB_NODE
            CF_AGENT --> API_NODE
        end
    end

    subgraph Phone["Nodo Móvil del tester (fuera de la Wi-Fi, datos móviles)"]
        APK["APK com.tesis.asistente v1.0.75 + Motor Dual ONNX/ML Kit embebido"]:::mobile
    end

    subgraph Internet["Servicios en la Nube (WAN)"]
        CF_EDGE["Cloudflare Edge *.trycloudflare.com (HTTP/2 IPv4) / localhost.run"]:::cloud
        GOOGLE_AI["generativelanguage.googleapis.com"]:::cloud
        SMTP_CLOUD["Servidor SMTP + Nominatim OSM"]:::cloud
    end

    APK -->|"HTTPS :443"| CF_EDGE
    CF_EDGE -->|"túnel saliente"| CF_AGENT
    APK -.->|"fallback LAN HTTP :3000 (misma red)"| API_NODE
    API_NODE -->|"HTTPS :443"| GOOGLE_AI
    API_NODE -->|"SMTP :587"| SMTP_CLOUD
```
*Leyenda: Topología física de ejecución verificada. El APK llega al backend por el túnel público; si recibe error de red / 530 / 502 reintenta contra la IP LAN (`192.168.100.17:3000`). Sin internet, el Escáner Visual resuelve en el procesador local con el motor embebido ONNX YOLOv8 + ML Kit y la guía peatonal queda bloqueada.*

[↑ Volver al índice](#toc)

---

<a id="s7"></a>
## 7. Inteligencia artificial y modelos

Esta sección detalla la arquitectura de Inteligencia Artificial híbrida del proyecto, el inventario completo de modelos en la nube y locales, el pipeline de inferencia multimodal, la cascada de tolerancia a fallos y la evaluación experimental.

<a id="s7-1"></a>
### 7.1 Clasificación del uso de IA

El sistema implementa el modo **Híbrido (`CLOUD_API` + `LOCAL_ON_DEVICE`)**:
- **¿Por qué se requiere IA y no reglas deterministas?** La lectura de textos sobre superficies curvas o irregulares (botellas, cajas de medicamentos, recibos) y la descripción semántica de objetos cotidianos (identificar qué objeto es, su material, color y marca) sobre imágenes arbitrarias tomadas por una persona no vidente no pueden resolverse mediante heurísticas fijas.
- **¿Qué ocurre si la IA en la nube no está disponible?** El sistema detecta proactivamente la ausencia de red (`HardwareControls.checkInternetStatus()` y `/api/vision/status`), anuncia por voz el cambio de modo y conmuta sin intervención manual en el Escáner Visual al motor local embebido en el APK (`mlkit-dual-bundled-v2`: `LocalVisionEngine.kt` + `YoloOnnxEngine.kt` con `yolov8l_seg.onnx` y `yolov8m_oiv7.onnx` + Google ML Kit OCR `16.0.1` y respaldo `efficientnet_lite2.tflite`). En Detección de Objetos (`/navigate`), ante fallo o ausencia de red, la cola TTS reproduce la frase de respaldo (`"Mantén precaución, actualizando vista."`).

<a id="s7-2"></a>
### 7.2 Inventario de modelos

> [!IMPORTANT]
> Todos los modelos utilizan identificadores fijados en `backend/src/config/env.ts`, `backend/public/updates/version.json`, `backend/prisma/seed.ts` y `backend/src/modules/vision/models/model-manifest.json`.

| ID | Tarea | Tipo | Origen | Proveedor / Framework | Modelo y versión fijada | Licencia | Tamaño / Contexto | Entrada → Salida | Latencia / Timeout | Métrica principal |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **MD-01** | OCR, VQA y Guía Peatonal (`/navigate`) (Principal) | VLM Multimodal | API Externa | Google AI Studio (`v1beta`) | `gemini-3.1-flash-lite` | Términos Google AI | Salida máx. `250 tokens` (`550` en `/navigate`) | Imagen(es) Base64 JPEG + Prompt sistema → Texto o JSON (`indicaciones_secuenciales`) | Timeout `12000 ms` (`1` reintento `350 ms` en `503`, `latencyMs` reportado) | Exactitud, concisión y baja latencia (~1.5–2.2 s) |
| **MD-02** | Respaldo Cloud Nivel 1 | VLM Multimodal | API Externa | Google AI Studio (`v1beta`) | `gemini-3.5-flash-lite` | Términos Google AI | Salida máx. `250 tokens` (`550` en `/navigate`) | Imagen(es) Base64 JPEG + Prompt → Texto o JSON | Timeout `18000 ms` (`1` reintento `350 ms` en `503`) | Tasa de recuperación ante `429` o `503` |
| **MD-03** | Respaldo Cloud Nivel 2 | VLM Multimodal | API Externa | Google AI Studio (`v1beta`) | `gemma-4-26b-a4b-it` | Términos Google AI | `thinkingConfig: { thinkingLevel: 'MINIMAL' }`, `maxOutputTokens >= 380` | Imagen(es) Base64 JPEG + Prompt → Texto o JSON (parser tolerante a preámbulos) | Timeout `6000 ms` (`1` intento) | Fidelidad visual y continuidad ante cuota Gemini |
| **MD-04** | Respaldo Cloud Nivel 3 | VLM Multimodal | API Externa | Google AI Studio (`v1beta`) | `gemma-4-31b-it` | Términos Google AI | `thinkingConfig` / `maxOutputTokens >= 380` | Imagen(es) Base64 JPEG + Prompt → Texto o JSON | Timeout `6000 ms` (`1` intento) | Disponibilidad de respaldo final en la nube |
| **MD-05** | OCR y Descripción de Objetos Offline en Dispositivo | OCR + Segmentación/Detección Dual + Clasificación | Local On-Device (embebido en APK `bundled: true`) | `onnxruntime-android:1.20.0` + Google ML Kit (`text-recognition:16.0.1`, `object-detection:17.0.2`, `image-labeling:17.0.9`, `image-labeling-custom:17.0.3`) | `yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` + `efficientnet_lite2.tflite` (`mlkit-dual-bundled-v2` v`7.0.0`) | MIT / AGPL-3.0 / Apache-2.0 / Términos Google ML Kit | `87.87 MB` (`80` clases COCO + máscaras `160x160`) + `50.12 MB` (`601` clases OIV7) + `6.83 MB` (`efficientnet_lite2`) | `Bitmap` cámara → Texto OCR o descripción en español (`SpanishVisionDictionary.kt`) | Ejecución embebida on-device (sin descarga externa) | Continuidad 100% sin internet en Escáner Visual |

<a id="s7-3"></a>
### 7.3 Pipeline de inferencia

El siguiente diagrama muestra el pipeline completo desde la captura en el Escáner Visual (`960 px` JPEG `0.85`, timeout `28000 ms`) o en Guía Peatonal (**1 frame** `384 px` JPEG `0.52`, cada `3.5 s`, timeout `30000 ms`) hasta la reproducción auditiva:

```mermaid
flowchart LR
    classDef app fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef ia fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    A["Captura Frame: Escáner (960px 0.85) o Guía (1 frame 384px 0.52 / 3.5s)"]:::app --> B["Verificación Proactiva de Red"]:::app
    B -->|"Online"| C["GeminiService (Cascada MD-01..MD-04: 12s / 18s / 6s)"]:::ia
    B -->|"Offline / Fallo Cloud (Escáner)"| D["LocalVisionEngine (ML Kit OCR + YoloOnnxEngine yolov8l_seg/oiv7 + respaldo TFLite)"]:::ia
    C --> E["Filtro thought + Parser JSON Gemma 4 + buildSequentialGuidance()"]:::app
    D --> G["Normalizador Fonético Anti-Deletreo"]:::app
    E --> G
    G --> H["Android TTS / Cola Doble Búfer (PHRASE_GAP_MS = 250ms)"]:::app
```
*Leyenda: Pipeline de inferencia visual híbrido mostrando las etapas de preprocesamiento, cascada cloud de 4 modelos, motor local embebido ONNX YOLOv8 + ML Kit y reproducción TTS.*

<a id="s7-4"></a>
### 7.4 Integración por API externa

Implementada en [`backend/src/modules/vision/gemini.service.ts`](backend/src/modules/vision/gemini.service.ts), [`backend/src/modules/vision/vision.service.ts`](backend/src/modules/vision/vision.service.ts) y [`backend/src/modules/vision/vision.schema.ts`](backend/src/modules/vision/vision.schema.ts):
- **Endpoint y Autenticación:** `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` enviando la clave exclusivamente desde el servidor mediante la cabecera HTTP `x-goog-api-key`.
- **Cascada de 4 modelos cloud de alta cuota (`env.ts`):** `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`. Todos los modelos con `jsonMode: true` envían `responseMimeType: 'application/json'`; para `gemma-4-*`, `gemini.service.ts` fuerza `thinkingConfig: { thinkingLevel: 'MINIMAL' }` y `maxOutputTokens >= 380` junto con el parser tolerante `parseNavigationResponse` ante posibles preámbulos de texto.
- **Guía peatonal (`/api/vision/navigate`):** Recibe `imagen_base64` e `imagenes_base64` (`[frame1]` desde `ObjectDetectionScreen.tsx`, con `maxOutputTokens: 550`), prohíbe en el prompt estimar distancias en metros al no existir LiDAR (`distancia_m` nullable/opcional en `vision.schema.ts`, `null` en fallback) y genera `indicaciones_secuenciales` (exactamente **2 oraciones breves**) con respaldo determinista `buildSequentialGuidance()` en `vision.service.ts`.
- **Prompts del sistema (`vision.service.ts`):**
  - `OCR_SYSTEM_PROMPT`: *"Asistente visual para personas ciegas. Analiza la imagen en máximo 40 palabras: indica primero de dónde proviene el texto (ej. 'El texto proviene de una hoja y dice:', 'El texto proviene de una botella de agua y dice:') y enseguida lee textualmente lo que dice en voz natural sin símbolos raros ni markdown. Si no hay texto visible, responde exactamente: 'No se detectó ningún texto frente a la cámara.'"*
  - `DESCRIBE_SYSTEM_PROMPT`: *"Asistente visual para personas ciegas. Describe en máximo 35 palabras el objeto principal frente a la cámara: qué es, marca si se ve, de qué material o envase está hecho (ej. vidrio retornable, plástico, lata, papel) y su color o detalle clave. Sé directo, en español natural sin markdown ni introducciones."*
- **Resiliencia y telemetría:** Timeouts diferenciados por modelo (`12000 ms` primario, `18000 ms` respaldos Gemini, `6000 ms` `gemma-4-*`), `1` reintento rápido tras `350 ms` para modelos Gemini ante errores `503`/red (`maxModelTries = 2`; `1` intento en `gemma-4-*`), reporte de `latencyMs`, *circuit breaker* en memoria (`modelCooldowns`) activado **únicamente ante `HTTP 429`** (`35 s` RPM / `15 min` RPD) para no expulsar modelos Gemini tras un `503` aislado, y clasificación diagnóstica (`QUOTA_EXCEEDED`, `SERVICE_UNAVAILABLE`, `TIMEOUT`, `NETWORK_ERROR`, `AUTH_ERROR`, `API_ERROR`).

<a id="s7-5"></a>
### 7.5 Modelos locales

El motor local on-device **`mlkit-dual-bundled-v2`** (`version: "7.0.0"`, `bundled: true`) se empaqueta directamente dentro de `frontend/android/app/src/main/assets/models/` con `noCompress 'tflite', 'onnx'` en `build.gradle`, eliminando por completo la necesidad de descargas post-instalación:
- **Orquestador Nativo (`LocalVisionEngine.kt`):** Recibe el `Bitmap` desde `HardwareControlsPlugin.kt` (`analyzeImageOffline`) y enruta según el modo:
  - **Modo OCR (`leer`):** Ejecuta **Google ML Kit Text Recognition** (`com.google.mlkit:text-recognition:16.0.1`) directamente en el dispositivo.
  - **Modo Descripción de Objetos (`describir`):** Invoca **`YoloOnnxEngine.kt`** sobre **ONNX Runtime Android** (`com.microsoft.onnxruntime:onnxruntime-android:1.20.0`) ejecutando en paralelo/fusión **`yolov8l_seg.onnx`** (`87.87 MB`, 80 clases COCO + máscaras `160x160`) y **`yolov8m_oiv7.onnx`** (`50.12 MB`, 601 clases Open Images V7). Las detecciones se fusionan por **IoU y completitud de objeto** y se traducen a español natural mediante **`SpanishVisionDictionary.kt`** con supresión jerárquica de clases genéricas. Como respaldo adicional ante escenas sin detección YOLO o baja confianza, consulta Google ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9` e `image-labeling-custom:17.0.3` con `efficientnet_lite2.tflite` de `6.83 MB`).

| Perfil de Hardware Móvil | Procesador / SoC | Memoria RAM | Espacio en Assets Embebidos (APK) | Tiempo de Respuesta Local |
| :--- | :--- | :--- | :--- | :--- |
| **Mínimo soportado** | Android 8.0+ (ARM64 `arm64-v8a` / `armeabi-v7a`) | $4\text{ GB}$ | `~144.8 MB` (`87.87 MB` + `50.12 MB` ONNX + `6.83 MB` TFLite) | Depende de SoC (`[DATO REAL REQUERIDO]`) |
| **Recomendado (Dispositivo de prueba)** | Samsung Galaxy S24 Ultra (Snapdragon 8 Gen 3) | $12\text{ GB}$ | `~144.8 MB` (`yolov8l_seg` + `yolov8m_oiv7` + `efficientnet_lite2`) | Inferencia local inmediata desde el primer uso |

<a id="s7-6"></a>
### 7.6 Modelo entrenado en el proyecto

**No aplica:** El proyecto no entrena modelos desde cero; utiliza modelos fundacionales preentrenados en la nube (familia Google Gemini 3.x y Gemma 4) y modelos preentrenados embebidos en el dispositivo (`yolov8l_seg.onnx`, `yolov8m_oiv7.onnx`, `efficientnet_lite2.tflite` y Google ML Kit), integrados con fusión por IoU, diccionario español (`SpanishVisionDictionary.kt`), postprocesamiento fonético y validación Zod.

<a id="s7-7"></a>
### 7.7 RAG, agentes y herramientas

**No aplica:** El sistema no emplea generación aumentada por recuperación (RAG) sobre bases vectoriales ni bucles de agentes autónomos; utiliza un pipeline determinista de enrutamiento de comandos de voz (`VoiceIntentRouter.ts`) y un orquestador híbrido de visión (`VisionService`).

<a id="s7-8"></a>
### 7.8 Evaluación y métricas

Protocolo de verificación ejecutado sobre el conjunto de pruebas de integración (`backend/test/integration/routes.test.ts` y `frontend/src/test/HardwareControls.test.ts`) y pruebas en vivo con cámara sobre el dispositivo Samsung Galaxy S24 Ultra:

| Escenario evaluado | Modo de ejecución | Resultado observado | Latencia / Parámetro medido |
| :--- | :--- | :--- | :--- |
| Lectura de hoja impresa y pantalla electrónica | Cloud (`gemini-3.1-flash-lite` + cascada) | Identifica la superficie de origen y lee el texto completo sin markdown. | Timeout `12000 ms` (`18000 ms` respaldos / `6000 ms` Gemma 4; cliente `28000 ms`) |
| Descripción de botella / envase con marca | Cloud (`gemini-3.1-flash-lite` + cascada) | Indica tipo de envase, marca, material (plástico/vidrio) y color en $< 35$ palabras. | Timeout `12000 ms` (`18000 ms` respaldos / `6000 ms` Gemma 4; cliente `28000 ms`) |
| Guía peatonal continua (`/api/vision/navigate`) | Cloud (4 modelos + cola doble búfer TTS) | Captura 1 frame (`384 px`, JPEG `0.52`) cada `3.5 s`; devuelve `indicaciones_secuenciales` (2 oraciones sin metros) e interrumpe de inmediato en `riesgo === 'ALTO'` o `DETENERSE`. | Timeout cliente `30000 ms`, `QUOTA_BACKOFF_MS = 6500 ms`, `PHRASE_GAP_MS = 250 ms` |
| Conmutación por apagado de Wi-Fi y Datos Móviles | Local On-Device (`mlkit-dual-bundled-v2`: ML Kit OCR + `YoloOnnxEngine`) | Activa modo local silenciosamente al entrar y al capturar sin red verbaliza el Toast completo + pausa de $1.2\text{ s}$ y procesa localmente con `LocalVisionEngine.kt` (`ML Kit OCR` / `yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` + respaldo `efficientnet_lite2.tflite`). | Ejecución on-device (`[DATO REAL REQUERIDO: latencia P95 formal]`) |

<a id="s7-9"></a>
### 7.9 Degradación y fallback

El siguiente diagrama de flujo y el diagrama de secuencia modelan la lógica exacta de verificación proactiva, cascada de respaldo en la nube y conmutación al modelo local en el teléfono:

```mermaid
flowchart TD
    classDef app fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef ia fill:#ede9fe,stroke:#7c3aed,color:#0f172a;
    classDef warn fill:#fef3c7,stroke:#d97706,color:#0f172a;

    A["Entrada a Escáner Visual o Cambio de Red"]:::app --> B{"¿checkInternetStatus() y /api/vision/status OK?"}
    B -->|"No (Sin Internet)"| C["Activa silenciosamente isLocalAiMode = true (Toast + Pausa 1.2s al capturar)"]:::warn
    C --> D["Listo para Captura Local Embebida"]:::ia
    B -->|"Sí (Con Internet)"| E["Estado: Modo Cloud Activo"]:::app

    D --> F["Usuario presiona Subir Volumen"]:::app
    F --> G["Ejecuta HardwareControls.analyzeImageOffline (En el Teléfono)"]:::ia

    E --> H["Usuario presiona Subir Volumen"]:::app
    H --> I["Intento 1: gemini-3.1-flash-lite (12000ms + 1 reintento 350ms)"]:::ia
    I -->|"Fallo 429/503/Timeout"| J["Intentos 2..4: gemini-3.5-flash-lite (18s) -> gemma-4-26b/31b (6s)"]:::ia
    I -->|"200 OK"| K["Reproduce respuesta por Voz TTS"]:::app
    J -->|"200 OK"| K
    J -->|"Agotados los 4 modelos"| C
```
*Leyenda: Árbol de decisión de enrutamiento híbrido y degradación elegante ante caídas de red o saturación de cuota.*

```mermaid
sequenceDiagram
    autonumber
    actor U as Persona No Vidente
    participant UI as VisualScannerScreen
    participant HW as HardwareControlsPlugin (Android)
    participant API as Backend Fastify (/api/vision)
    participant GEM as Google AI Studio (4 Modelos)

    U->>UI: Abre pantalla "Escáner visual"
    UI->>HW: speak("Presiona el botón de subir volumen para leer el texto frente a ti.")
    HW-->>UI: onDone (UtteranceProgressListener)
    UI->>HW: checkInternetStatus()
    alt Sin conexión Wi-Fi ni Datos Móviles
        HW-->>UI: { online: false }
        U->>UI: Presiona botón físico Subir Volumen
        UI->>HW: speak("Sin conexión a internet. Se entrará en ejecución modelo de IA local...")
        HW-->>UI: onDone + Pausa 1200ms
        UI->>HW: analyzeImageOffline(frameBase64, mode)
        HW-->>UI: Respuesta local LocalVisionEngine (ML Kit OCR / YoloOnnxEngine + SpanishVisionDictionary)
        UI->>HW: speak(resultado)
    else Con conexión a Internet
        HW-->>UI: { online: true }
        U->>UI: Presiona botón físico Subir Volumen
        UI->>API: POST /api/vision/ocr-scan (o /describe, timeout 28000ms)
        loop Cascada hasta 4 modelos (gemini-3.1-flash-lite .. gemma-4-31b-it)
            API->>GEM: POST :generateContent (x-goog-api-key, 12s / 18s / 6s)
        end
        alt Algún modelo responde 200 OK
            GEM-->>API: Texto generado (<40 palabras)
            API-->>UI: { texto_o_descripcion, latencyMs, fallback_local_required: false }
            UI->>HW: speak(texto_o_descripcion)
        else Fallo total de red o cuota agotada
            API-->>UI: { fallback_local_required: true }
            UI->>HW: speak("Sin conexión a internet. Se entrará en ejecución modelo de IA local...")
        end
    end
```
*Leyenda: Diagrama de secuencia detallando la sincronización de voz (`onDone`) para evitar que el Toast sea interrumpido antes de capturar con el modelo local.*

<a id="s7-10"></a>
### 7.10 Costos, latencia y hardware

- **Costo de operación en la nube:** La cuenta configurada combina cuotas Free Tier / Tier 1 prepago de Google AI Studio sobre **4 modelos de alta cuota** (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemma-4-26b-a4b-it`, `gemma-4-31b-it`). En Free Tier el costo base es **$\$0.00\text{ USD/mes}$** y en entorno Tier 1 con prepago el consumo por llamada sigue las tarifas vigentes de Google AI Studio.
- **Costo de operación local:** **$\$0.00\text{ USD}$**, ejecutándose íntegramente sobre la CPU/RAM del teléfono Android del usuario mediante el motor embebido `LocalVisionEngine.kt` (`ONNX Runtime` + `Google ML Kit`).

<a id="s7-11"></a>
### 7.11 IA responsable, privacidad y licencias

- **Minimización de datos:** Los fotogramas capturados por la cámara se redimensionan en memoria a un máximo de $960\text{ px}$ (JPEG `0.85`) en el Escáner Visual (`captureVideoFrameBase64`) y a $384\text{ px}$ (JPEG `0.52`, `1` frame cada `3.5 s`) en Detección de Objetos (`ObjectDetectionScreen.tsx`), y **no se almacenan como archivos de imagen en disco ni en la base de datos**; únicamente se persiste el texto resultante en `escaneos_visuales.texto_o_descripcion` cuando existe una sesión activa.
- **Transparencia:** La interfaz informa verbal y visualmente al usuario cuando opera con el modelo de IA local (`● IA Local Activa`) o cuando se utilizó un modelo de respaldo en la nube.

[↑ Volver al índice](#toc)

---

<a id="s8"></a>
## 8. Reglas de negocio y motores de procesamiento

Esta sección especifica las reglas declarativas del dominio, los algoritmos matemáticos e inerciales implementados y las políticas de tolerancia a fallos.

<a id="s8-1"></a>
### 8.1 Reglas declarativas del dominio

| ID | Precondición | Regla de negocio | Acción del sistema | Excepción / Error | RF relacionado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **BR-01** | Solicitud de borrado de usuario o contacto | Prohibido ejecutar borrado físico (`DELETE`) sobre las tablas `usuarios` y `contactos_emergencia`. | Ejecuta `UPDATE` asignando `activo = false` y `eliminado_en = NOW()`. | Si el registro no pertenece al usuario autenticado, devuelve `404 Not Found`. | `RF-03`, `RF-09` |
| **BR-02** | Creación o edición de contacto de emergencia | Un mismo usuario no puede registrar dos contactos activos con el mismo número de teléfono. | Verifica unicidad sobre `(id_usuario, telefono, activo = true, eliminado_en = null)`. | Devuelve `409 Conflict` con diagnóstico descriptivo. | `RF-09` |
| **BR-03** | Intento de cancelación de alerta SOS | Una alerta SOS solo puede cancelarse dentro de los primeros **10 segundos** ($\le 10000\text{ ms}$) posteriores a su creación. | Calcula `elapsedMs = Date.now() - alerta.fecha_creacion.getTime()`. Si $\le 10000$, actualiza a `CANCELADA`. | Si `elapsedMs > 10000`, rechaza con `409 Conflict` (`CANCEL_WINDOW_EXPIRED`). | `RF-10`, `RF-11` |
| **BR-04** | Selección de canales de alerta SOS | Solo los canales con `implementado_produccion = true` en `canales_notificacion` ejecutan despacho externo real. | Despacha correo por canal `CORREO` (`Disponible` vía SMTP Nodemailer (`SMTP_FROM`) + Nominatim) y mantiene `WHATSAPP` y `SMS` como `Futura actualización` (trazas `NO_IMPLEMENTADO_PROD`). | Si ningún contacto tiene correo válido, registra intento fallido en bitácora. | `RF-11` |
| **BR-05** | Navegación entre Paso 1 y Paso 2 de registro | El retroceso desde Contacto de Emergencia (Paso 2) hacia Datos Personales (Paso 1) y el avance posterior deben conservar todos los campos previamente llenados. | Sincroniza instantáneamente los estados en `asistente_step1_data` y `asistente_step2_data` (`localStorage`). | Se limpia únicamente tras completar el registro con éxito (`201 Created`). | `RF-01` |
| **BR-06** | Coexistencia de voz con Android TalkBack | Las pestañas y botones de navegación no deben emitir voz propia al recibir foco o cambiar entre *Leer texto* y *Describir objeto*. | Emite únicamente retroalimentación háptica (`50 ms`); la voz propia se reserva para `Toast`, validaciones `onBlur` y lectura de resultados de cámara. | — | `RF-12` |
| **BR-07** | Bloqueo de login manual en cuentas creadas con Google | Si una cuenta tiene `google_sub` y `password_hash = null`, no debe validarse por contraseña local. | Rechaza con `HTTP 401` y `code: 'GOOGLE_ACCOUNT_NO_PASSWORD'` indicando presionar «Continuar con Google». | `401 Unauthorized` (`GOOGLE_ACCOUNT_NO_PASSWORD`). | `RF-02` |

<a id="s8-2"></a>
### 8.2 Algoritmos de validación, cálculo o inferencia

#### Algoritmo 1: Detección Inercial de Caídas 24/7 y Alarma Nativa (`InertialFallDetector.ts` e `InertialFallForegroundService.kt`)

El servicio nativo en segundo plano (`InertialFallForegroundService.kt`) y el detector web (`InertialFallDetector.ts`) evalúan en tiempo real las lecturas del acelerómetro triaxial $(a_x, a_y, a_z)$ expresadas en múltiplos de la gravedad terrestre ($g = 9.80665\text{ m/s}^2$) y del giroscopio ($\text{rad/s}$):

$$a_{\text{mag}}(t) = \frac{\sqrt{a_x(t)^2 + a_y(t)^2 + a_z(t)^2}}{9.80665}$$

La detección en `InertialFallForegroundService.kt` e `InertialFallDetector.ts` (calibración **95% rigor Apple Watch**, sin patrón por giro/sacudida pura para evitar falsos positivos al rotar `90°` vertical ↔ horizontal) contempla **2 patrones biomecánicos**, filtro de gravedad independiente de frecuencia (`tau = 0.18 s`) y **fallback angular suavizado** sin giroscopio hardware:
1. **Patrón A (Caída libre + Impacto):** fase de ingravidez sostenida ($a_{\text{mag}} < 0.28\text{ G}$ por $\ge 140\text{ ms}$) seguida de impacto ($\ge 5.20\text{ G}$ con giro $\ge 4.80\text{ rad/s}$, o impacto plano extremo $\ge 7.50\text{ G}$ con giro $\ge 2.50\text{ rad/s}$) en ventana $\le 500\text{ ms}$.
2. **Patrón B (Choque severo directo):** impacto violento ($\ge 6.50\text{ G}$ total y aceleración lineal $\ge 4.50\text{ G}$) acompañado de giro brusco ($\ge 5.50\text{ rad/s}$).
- **Post-impacto con cancelación por recuperación voluntaria:** tras `500 ms` de asentamiento/rebote, verifica inmovilidad estricta durante **`2200 ms`** (`linearG < 0.25G` y `gyro < 0.70 rad/s`) y cambio postural ($\ge 50^\circ$ en Patrón A o $\ge 55^\circ$ en Patrón B respecto a `baselineGravity` previo, salvo pico extremo); si detecta movimiento voluntario (`linearG >= 0.65G` o `gyro >= 2.20 rad/s`), aborta a `IDLE` de inmediato.
- **Alarma nativa en segundo plano y control físico 24/7:** al confirmar caída, activa `STREAM_ALARM` al `90%`, pitido con `ToneGenerator`, TTS sin solapamiento vía `UtteranceProgressListener` diciendo `"¡Ayuda, me caí! Presiona dos veces subir volumen."`, lanza `FullScreenIntent` sobre pantalla bloqueada, habilita detención inmediata con **2x Subir Volumen** dentro y fuera de la app (`MediaSession` + `VolumeProvider` + `AudioTrack` silencioso) y ejecuta despacho HTTP autónomo tras **`10 s`** si no fue cancelada.

```mermaid
flowchart TD
    classDef sensor fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef rule fill:#fef3c7,stroke:#d97706,color:#0f172a;
    classDef crit fill:#fee2e2,stroke:#dc2626,color:#0f172a;
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#0f172a;

    A["Sensores 24/7: Acelerómetro + Giroscopio (o fallback angular suavizado)"]:::sensor --> B{"¿Patrón A (<0.28G >=140ms + >=5.20G/4.80 rad/s) o B (>=6.50G + lineal >=4.50G + 5.50 rad/s)?"}:::rule
    B -->|"No (ej. giro 90° o sacudida)"| A
    B -->|"Sí"| P["Asentamiento 500ms -> Inmovilidad 2200ms (<0.25G, <0.70 rad/s) + Postura >=50°/55°"]:::rule
    P -->|"Movimiento voluntario o sin cambio postural"| A
    P -->|"Confirma"| D["Alarma STREAM_ALARM 90% + ToneGenerator + TTS + FullScreenIntent"]:::crit
    D --> E["Cuenta Regresiva 10s (MediaSession + VolumeProvider + AudioTrack)"]:::rule
    E --> F{"¿2x Subir Volumen o Cancelar por Voz/Botón <= 10s?"}:::rule
    F -->|"Sí"| G["Detiene Alarma / POST /api/sos/cancel -> CANCELADA"]:::ok
    F -->|"No (Expira 10s)"| H["Despacho HTTP autónomo POST /api/sos/dispatch -> SMTP + Nominatim"]:::crit
```
*Leyenda: Flujo algorítmico de detección de caídas 24/7 al 95% rigor Apple Watch (2 patrones biomecánicos, aborto por recuperación voluntaria, alarma nativa y ventana de cancelación de 10 segundos `BR-03`).*

#### Algoritmo 2: Fusión Espacial Dual YOLO y Respaldo ML Kit / EfficientNet-Lite2 (`YoloOnnxEngine.kt` y `LocalVisionEngine.kt`)

Para `mode = "object"` sin internet en el Escáner Visual, el motor nativo escala la imagen a `640x640` (letterbox) y ejecuta dos etapas:
1. **Pipeline principal segmentado en paralelo (`YoloOnnxEngine.kt`):** corre `yolov8l_seg.onnx` ($80$ clases COCO + máscaras $160\times 160$, umbral $0.40$) y `yolov8m_oiv7.onnx` ($601$ clases Open Images V7, umbral $0.34$) con NMS ($\text{IoU} = 0.45$).
2. **Fusión por $\text{IoU} \ge 0.45$ y prioridad de completitud:** si ambos coinciden en la misma caja, suma $+0.15$ al puntaje; ordena priorizando objetos **100% completos dentro del encuadre** (`isComplete`) sobre objetos cortados en los bordes, traduce y suprime sinónimos con `SpanishVisionDictionary.kt`, y solo agrega un segundo objeto distinto si su puntaje es $\ge 0.65$.
3. **Respaldo sin cajas YOLO:** si ambos modelos YOLO devuelven $0$ detecciones, usa `ML Kit ObjectDetection` + recorte por caja y fusiona `ML Kit Image Labeling` (peso $0.55$, umbral $0.60$) + `efficientnet_lite2.tflite` (peso $0.45$, umbral $0.42$) con bono de consenso $+0.25$.

<a id="s8-3"></a>
### 8.3 Políticas de degradación y tolerancia a fallos

| Componente | Falla detectada | Umbral / Condición | Comportamiento de respaldo | Impacto operativo |
| :--- | :--- | :--- | :--- | :--- |
| **Modelo Principal Cloud (`gemini-3.1-flash-lite`)** | Error HTTP `429`, `503` o Timeout | `> 12000 ms` (primario; `18000 ms` respaldos / `6000 ms` Gemma 4) o HTTP $\neq 200$ | En `503`/red reintenta `1` vez tras `350 ms` y luego escala (`gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`); *circuit breaker* en memoria aplica cooldown **solo ante `HTTP 429`**. | Transparente para el usuario; `latencyMs` reportado. |
| **Conectividad total a Internet** | Sin red Wi-Fi / Datos o caída total de la nube | `checkInternetStatus().online == false` o `/api/vision/status` inalcanzable | En Escáner Visual activa modo local silenciosamente al entrar y al capturar anuncia por Toast hablado + pausa $1.2\text{ s}$ ejecutando `LocalVisionEngine.kt` (`ML Kit OCR` + `YoloOnnxEngine` `yolov8l_seg`/`yolov8m_oiv7` + respaldo ML Kit/`efficientnet_lite2.tflite`). En Detección de Objetos reproduce `"Mantén precaución, actualizando vista."`. | Operación 100% offline en Escáner Visual sin caída del servicio. |
| **Servidor SMTP (`Nodemailer`)** | Credenciales SMTP vacías en desarrollo | `SMTP_USER == ""` o fallo de socket | Ejecuta simulación segura devolviendo `simulated: true` y registra el intento en BD; en producción envía desde el correo SMTP configurado en `backend/.env` con geocodificación Nominatim. | Permite pruebas integrales sin bloquear la transacción de alerta SOS. |

<a id="s8-4"></a>
### 8.4 Parámetros configurables

| Parámetro | Valor por defecto | Archivo donde se define | Descripción |
| :--- | :--- | :--- | :--- |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | `backend/.env` / `env.ts` | Modelo multimodal primario en la nube. |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.5-flash-lite,gemma-4-26b-a4b-it,gemma-4-31b-it` | `backend/.env` / `env.ts` | Cadena ordenada de 3 modelos de respaldo (4 modelos totales en cascada). |
| `LOCAL_VISION_MODEL_DIR` | `src/modules/vision/models` | `backend/.env` / `env.ts` | Ruta del manifiesto base local (`model-manifest.json`); el identificador vigente `mlkit-dual-bundled-v2` v`7.0.0` (`bundled: true`) se declara en `backend/public/updates/version.json` y `frontend/src/config/api.ts`, mientras los `.onnx`/`.tflite` residen embebidos en `frontend/android/app/src/main/assets/models/`. |
| `CAPTURE_INTERVAL_MS` / `QUOTA_BACKOFF_MS` | `3500 ms` / `6500 ms` | `frontend/src/pages/ObjectDetectionScreen.tsx` | Ritmo de captura de 1 frame (`384 px`, JPEG `0.52`, timeout `30000 ms`) y espera tras `QUOTA_EXCEEDED`. |
| `PHRASE_GAP_MS` | `250 ms` | `frontend/src/pages/ObjectDetectionScreen.tsx` | Pausa entre frases en la cola doble búfer TTS (`runSpeechBatch` / `enqueueSpeechBatch`). |
| `PASSWORD_MAX_LENGTH` | `64` | `frontend/src/core/utils/passwordValidator.ts` | Longitud máxima de contraseña en Login y Registro. |
| `velocidad_voz` | `1.00` (rango `0.50` – `2.00`) | Tabla `configuraciones_usuario` | Velocidad de reproducción del sintetizador TTS por usuario. |
| `PALABRA_ACTIVACION` | `"Asistente"` (fija) | `frontend/src/core/voice/VoiceEngine.ts` | Palabra clave fija para comandos por voz (`asistente_wake_word` eliminada de `SettingsScreen.tsx` y `localStorage`; columna histórica conservada en BD). |

[↑ Volver al índice](#toc)

---

<a id="s9"></a>
## 9. Modelo de datos y persistencia

Esta sección presenta el diseño completo de la base de datos relacional PostgreSQL en Tercera Forma Normal (3FN), su diagrama Entidad-Relación de 24 tablas, el diccionario de datos, los índices de rendimiento y la estrategia de migraciones y borrado lógico.

<a id="s9-1"></a>
### 9.1 Diagrama entidad-relación

El siguiente diagrama `erDiagram` refleja fielmente las 24 entidades definidas en [`backend/prisma/schema.prisma`](backend/prisma/schema.prisma):

```mermaid
erDiagram
    ROLES ||--o{ USUARIOS : asigna
    USUARIOS ||--o| CONFIGURACIONES_USUARIO : configura
    USUARIOS ||--o{ CONTACTOS_EMERGENCIA : registra
    USUARIOS ||--o{ SESIONES_ASISTENCIA : inicia
    USUARIOS ||--o{ SESIONES_APP : registra_uso
    USUARIOS ||--o{ COMENTARIOS : envia
    USUARIOS ||--o{ COMENTARIOS : revisa
    USUARIOS ||--o{ REGISTROS_ERROR : asocia
    USUARIOS ||--o{ ALERTAS : dispara
    USUARIOS ||--o{ LOGS_AUDITORIA : genera

    MODULOS_ASISTENCIA ||--o{ SESIONES_ASISTENCIA : clasifica
    TIPOS_CONECTIVIDAD ||--o{ SESIONES_ASISTENCIA : define

    MODELOS_IA ||--o{ VERSIONES_MODELO : versiona
    VERSIONES_MODELO ||--o{ EVENTOS_DETECCION : procesa
    VERSIONES_MODELO ||--o{ ESCANEOS_VISUALES : ejecuta

    SESIONES_ASISTENCIA ||--o{ EVENTOS_DETECCION : contiene
    SESIONES_ASISTENCIA ||--o{ ESCANEOS_VISUALES : registra
    SESIONES_ASISTENCIA ||--o{ ALERTAS : origina

    CATEGORIAS_OBJETO ||--o{ OBJETOS_CATALOGO : agrupa
    OBJETOS_CATALOGO ||--o{ DETALLES_DETECCION : identifica
    NIVELES_RIESGO ||--o{ DETALLES_DETECCION : evalua
    EVENTOS_DETECCION ||--o{ DETALLES_DETECCION : desglosa

    TIPOS_ALERTA ||--o{ ALERTAS : tipifica
    NIVELES_RIESGO ||--o{ ALERTAS : pondera
    EVENTOS_DETECCION ||--o{ ALERTAS : desencadena

    ALERTAS ||--o{ NOTIFICACIONES : emite
    CONTACTOS_EMERGENCIA ||--o{ NOTIFICACIONES : recibe
    CANALES_NOTIFICACION ||--o{ NOTIFICACIONES : transporta
    NOTIFICACIONES ||--o{ INTENTOS_NOTIFICACION : audita

    USUARIOS {
        bigint id_usuario PK
        int id_rol FK
        string nombres
        string apellidos
        string correo UK
        string telefono
        date fecha_nacimiento
        int edad
        string password_hash
        string google_sub UK
        boolean activo
        timestamptz creado_en
        timestamptz actualizado_en
        timestamptz eliminado_en "Soft-delete"
    }

    CONTACTOS_EMERGENCIA {
        bigint id_contacto PK
        bigint id_usuario FK
        string nombre
        string parentesco
        string telefono
        string correo
        boolean activo
        timestamptz creado_en
        timestamptz actualizado_en
        timestamptz eliminado_en "Soft-delete"
    }

    ESCANEOS_VISUALES {
        bigint id_escaneo PK
        bigint id_sesion FK
        bigint id_version_modelo FK
        string modo_escaneo "OCR_TEXTO | DESCRIPCION_OBJETO"
        string tipo_superficie_origen
        text texto_o_descripcion
        int intentos_api_cloud
        boolean uso_fallback_local
        timestamptz fecha_hora
    }

    ALERTAS {
        bigint id_alerta PK
        bigint id_usuario FK
        bigint id_sesion FK
        bigint id_evento FK
        int id_tipo_alerta FK
        int id_nivel_riesgo FK
        string estado "PENDIENTE | RESUELTA | CANCELADA"
        string metodo_cancelacion "VOZ | BOTON"
        decimal latitud
        decimal longitud
        decimal precision_gps_m
        decimal pico_aceleracion_g
        decimal pico_giroscopio_rad_s
        timestamptz fecha_creacion
        timestamptz fecha_resolucion
    }

    NOTIFICACIONES {
        bigint id_notificacion PK
        bigint id_alerta FK
        bigint id_contacto FK
        int id_canal FK
        string destino
        string estado "PENDIENTE | ENVIADA | FALLIDA"
        timestamptz fecha_creacion
        timestamptz fecha_ultimo_intento
    }

    CANALES_NOTIFICACION {
        int id_canal PK
        string codigo UK "CORREO | WHATSAPP | SMS"
        string nombre UK
        boolean implementado_produccion
        string leyenda_estado
    }

    SESIONES_ASISTENCIA {
        bigint id_sesion PK
        bigint id_usuario FK
        int id_modulo FK
        int id_tipo_conectividad FK
        timestamptz fecha_inicio
        timestamptz fecha_fin
        int total_operaciones
        string estado "EN_PROCESO | FINALIZADA"
        text observacion
    }

    INTENTOS_NOTIFICACION {
        bigint id_intento PK
        bigint id_notificacion FK
        int numero_intento
        timestamptz fecha_intento
        string estado "ENVIADO | FALLIDO | REINTENTO"
        text respuesta_proveedor
        text mensaje_error
    }

    SESIONES_APP {
        bigint id_sesion_app PK
        bigint id_usuario FK
        string dispositivo
        timestamptz inicio
        timestamptz fin
        timestamptz ultima_actividad
    }

    COMENTARIOS {
        bigint id_comentario PK
        bigint id_usuario FK
        string texto
        string seccion
        string estado "NUEVO | REVISADO"
        bigint revisado_por FK
        timestamptz revisado_en
        timestamptz creado_en
    }

    REGISTROS_ERROR {
        bigint id_registro PK
        string nivel
        string origen
        string mensaje
        bigint id_usuario FK
        string ruta
        string metodo_http
        string modelo
        string codigo
        string dispositivo
        string version_app
        text stack
        timestamptz fecha
    }
```
*Leyenda: Diagrama Entidad-Relación (ER) del esquema PostgreSQL normalizado en 3FN (24 tablas).*

<a id="s9-2"></a>
### 9.2 Diccionario de datos

| Tabla física (`@@map`) | Modelo Prisma | Clave Primaria | Descripción funcional |
| :--- | :--- | :--- | :--- |
| `roles` | `Rol` | `id_rol` (`Int`) | Catálogo de roles de acceso (`USUARIO_NO_VIDENTE`, `ADMIN`). |
| `usuarios` | `Usuario` | `id_usuario` (`BigInt`) | Datos personales, credenciales Argon2id / Google OAuth2 y estado de borrado lógico. |
| `configuraciones_usuario` | `ConfiguracionUsuario` | `id_config` (`BigInt`) | Preferencias individuales de velocidad de voz, palabra de activación y vibración. |
| `contactos_emergencia` | `ContactoEmergencia` | `id_contacto` (`BigInt`) | Contactos familiares vinculados al usuario para recepción de alertas SOS. |
| `modulos_asistencia` | `ModuloAsistencia` | `id_modulo` (`Int`) | Catálogo de módulos operativos (`GUIA_CAMINO`, `ESCANER_VISUAL`, `PRACTICA_VOZ`). |
| `tipos_conectividad` | `TipoConectividad` | `id_tipo_conectividad` (`Int`) | Modalidades de red (`OFFLINE_LOCAL`, `ONLINE_CLOUD`, `HIBRIDO`). |
| `sesiones_asistencia` | `SesionAsistencia` | `id_sesion` (`BigInt`) | Registro de sesiones de uso por módulo y tipo de conectividad. |
| `modelos_ia` | `ModeloIa` | `id_modelo` (`Int`) | Catálogo maestro de motores de inteligencia artificial (locales y en la nube). |
| `versiones_modelo` | `VersionModelo` | `id_version_modelo` (`BigInt`) | Versiones específicas y rutas/endpoints de cada modelo de IA. |
| `categorias_objeto` | `CategoriaObjeto` | `id_categoria` (`Int`) | Agrupación semántica de objetos detectables en navegación. |
| `objetos_catalogo` | `ObjetoCatalogo` | `id_objeto` (`Int`) | Objetos base con su nivel de riesgo predeterminado. |
| `niveles_riesgo` | `NivelRiesgo` | `id_nivel_riesgo` (`Int`) | Escala jerárquica de criticidad (`BAJO`, `MEDIO`, `ALTO`). |
| `eventos_deteccion` | `EventoDeteccion` | `id_evento` (`BigInt`) | Cabecera de eventos de detección de obstáculos en navegación. |
| `detalles_deteccion` | `DetalleDeteccion` | `id_detalle` (`BigInt`) | Objeto individual detectado con confianza, distancia en metros y dirección. |
| `escaneos_visuales` | `EscaneoVisual` | `id_escaneo` (`BigInt`) | Resultado de lectura OCR o descripción de objetos, intentos cloud y flag de fallback local. |
| `tipos_alerta` | `TipoAlerta` | `id_tipo_alerta` (`Int`) | Clasificación del motivo de emergencia (`COLISION_INMINENTE`, `CAIDA_DESNIVEL`, `OBSTACULO_ESTATICO`, `BOTON_PANICO`). |
| `alertas` | `Alerta` | `id_alerta` (`BigInt`) | Evento de emergencia con coordenadas GPS, picos inerciales y estado de resolución. |
| `canales_notificacion` | `CanalNotificacion` | `id_canal` (`Int`) | Vías de alerta (`CORREO` implementado en producción; `WHATSAPP` y `SMS` en fase piloto no habilitados). |
| `notificaciones` | `Notificacion` | `id_notificacion` (`BigInt`) | Orden de envío de una alerta hacia un contacto por un canal específico. |
| `intentos_notificacion` | `IntentoNotificacion` | `id_intento` (`BigInt`) | Trazabilidad de cada intento de entrega al proveedor externo (SMTP). |
| `logs_auditoria` | `LogAuditoria` | `id_log` (`BigInt`) | Bitácora inmutable de acciones, fallos de IA y comandos de voz con contexto JSON. |
| `sesiones_app` | `SesionApp` | `id_sesion_app` (`BigInt`) | Sesiones de uso de la aplicación móvil por dispositivo (`inicio`, `fin`, `ultima_actividad`) para métricas administrativas. |
| `comentarios` | `Comentario` | `id_comentario` (`BigInt`) | Comentarios y sugerencias enviados por usuarios desde Ajustes (`estado`: `NUEVO` \| `REVISADO`, revisor y fecha). |
| `registros_error` | `RegistroError` | `id_registro` (`BigInt`) | Errores reportados desde cliente/app y fallos HTTP `5xx` del backend para diagnóstico en `/admin/errores`. |

<a id="s9-3"></a>
### 9.3 Índices, restricciones e integridad

Índices compuestos declarados en `schema.prisma` para optimizar las consultas frecuentes:
- `idx_usuarios_estado` sobre `usuarios(activo, eliminado_en)`: acelera el filtrado de usuarios activos excluyendo los dados de baja lógicamente.
- `idx_contactos_usuario` sobre `contactos_emergencia(id_usuario, activo, eliminado_en)`: acelera la carga de contactos activos durante el despacho SOS.
- `idx_alertas_usuario_estado` sobre `alertas(id_usuario, estado, fecha_creacion)`: optimiza la validación de alertas pendientes y el historial de emergencias.
- `idx_escaneos_sesion_fecha` sobre `escaneos_visuales(id_sesion, fecha_hora)` e `idx_logs_categoria_accion` sobre `logs_auditoria(categoria, accion)`.
- `idx_sesiones_app_usuario_inicio` sobre `sesiones_app(id_usuario, inicio)` e `idx_sesiones_app_inicio` sobre `sesiones_app(inicio)`: aceleran consultas de actividad y sesiones activas en `/api/admin/resumen`.
- `idx_comentarios_estado_fecha` sobre `comentarios(estado, creado_en)` e `idx_comentarios_usuario` sobre `comentarios(id_usuario)`: optimizan el listado y contadores de comentarios en `/api/admin/comentarios`.
- `idx_registros_error_fecha`, `idx_registros_error_nivel_fecha` e `idx_registros_error_origen_fecha` sobre `registros_error`: aceleran el filtrado de errores por nivel, origen y fecha en `/api/admin/errores`.

<a id="s9-4"></a>
### 9.4 Migraciones y datos semilla

- **Herramienta y migraciones:** Prisma Migrate (`npx prisma migrate dev`) con **2 migraciones** versionadas: `backend/prisma/migrations/20261115001256_init/migration.sql` (21 tablas iniciales en 3FN) y `backend/prisma/migrations/20261117040710_panel_admin/migration.sql` (agrega `sesiones_app`, `comentarios` y `registros_error` hasta **24 tablas**, con script de reversión `down.sql`).
- **Poblado inicial idempotente (`npm run prisma:seed`):** Ejecuta `backend/prisma/seed.ts` utilizando operaciones `upsert` para crear sin duplicados los roles, niveles de riesgo, módulos, tipos de conectividad, canales de notificación (`CORREO`, `WHATSAPP`, `SMS`), tipos de alerta, categorías de objetos, modelos de IA base y la cuenta administradora `admin123@gmail.com` (`ADMIN_DEFAULT_PASSWORD`). Adicionalmente, `npm run prueba:panel-admin` y `npm run prueba:panel-admin:limpiar` (`prisma/pruebas/poblar-panel-admin.ts`) permiten poblar o limpiar datos de prueba para el panel administrativo.

<a id="s9-5"></a>
### 9.5 Retención, respaldo y ciclo de vida del dato

- **Borrado lógico obligatorio:** Implementado en `UsuarioRepository.softDelete` y `ContactoRepository.softDelete` (verificado por la suite `backend/test/unit/soft-delete.test.ts`).
- **Trazabilidad histórica:** Las tablas `alertas`, `notificaciones`, `intentos_notificacion` y `logs_auditoria` son de solo inserción/actualización de estado y conservan la referencia al contacto incluso si este es desactivado posteriormente.

<a id="s9-6"></a>
### 9.6 Almacenes no relacionales, vectoriales y de archivos

- **Almacenamiento de artefactos en sistema de archivos:**
  - `backend/public/updates/`: Almacena `AsistenteVisual.apk`, `version.json` y `active-tunnel-url.txt` para distribución OTA.
  - `backend/src/modules/vision/models/`: Almacena `model-manifest.json` (expuesto en `GET /api/vision/local-model-info`).
  - `frontend/android/app/src/main/assets/models/`: Almacena embebidos en el APK `yolov8l_seg.onnx`, `yolov8m_oiv7.onnx`, sus archivos `*_labels.txt` y `efficientnet_lite2.tflite`.
  - `LOG_DIR` (`backend/src/config/logs.ts`): Almacena archivos de log diarios con retención de **14 días** y saneamiento de datos sensibles vía `sanear.ts`.

[↑ Volver al índice](#toc)

---

<a id="s10"></a>
## 10. Contratos de API e integraciones

Esta sección documenta las convenciones RESTful del servidor Fastify, el catálogo completo de endpoints verificados, el esquema de errores diagnósticos y ejemplos ejecutables con `curl`.

<a id="s10-1"></a>
### 10.1 Convenciones

- **Base URL Local / Red Móvil:** `http://<IP_SERVIDOR_LOCAL>:3000` (IP LAN de referencia actual en `frontend/src/config/api.ts`: `http://192.168.100.17:3000`).
- **Formato de carga útil:** `application/json; charset=utf-8` con soporte de serialización segura de `BigInt` a `string` (`app.ts`) y límite de cuerpo de petición de **10 MB** (`bodyLimit: 10 * 1024 * 1024`).
- **Autenticación:** Cabecera `Authorization: Bearer <TOKEN_JWT>` firmada con `@fastify/jwt`.

<a id="s10-2"></a>
### 10.2 Catálogo de endpoints

| ID | Método | Ruta | Descripción | Auth / Rol | Request Body / Params | Respuestas HTTP |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **API-01** | `GET` | `/health` | Estado de salud del servicio backend | Público | — | `200 OK` |
| **API-02** | `GET` | `/api/app/latest-version` | Manifiesto OTA (`version.json`) para auto-actualización obligatoria del APK | Público | — | `200 OK` |
| **API-03** | `POST` | `/api/auth/register` | Registro transaccional de usuario, configuración de voz y contactos iniciales | Público | `registerSchema` (`nombres`, `apellidos`, `correo`, `password` o `google_sub`, `contactos_emergencia`) | `201 Created`, `400 Bad Request`, `409 Conflict` |
| **API-04** | `POST` | `/api/auth/login` | Inicio de sesión real por correo/contraseña o `google_sub`; rechaza cuentas Google sin contraseña (`GOOGLE_ACCOUNT_NO_PASSWORD`) | Público | `loginSchema` (`correo`, `password` o `google_sub`) | `200 OK`, `400 Bad Request`, `401 Unauthorized` |
| **API-05** | `GET` | `/api/auth/me` | Obtiene el perfil completo del usuario autenticado y sus contactos activos | Bearer JWT | — | `200 OK`, `401 Unauthorized` |
| **API-06** | `GET` | `/api/contacts` | Lista los contactos de emergencia activos (`eliminado_en: null`) del usuario | Bearer JWT | — | `200 OK`, `401 Unauthorized` |
| **API-07** | `POST` | `/api/contacts` | Registra un nuevo contacto de emergencia validando unicidad de teléfono | Bearer JWT | `createContactSchema` (`nombre`, `parentesco`, `telefono`, `correo?`) | `201 Created`, `400`, `409 Conflict` |
| **API-08** | `PUT` | `/api/contacts/:id` | Actualiza los datos de un contacto existente verificando propiedad (anti-BOLA) | Bearer JWT | Param `:id` + `updateContactSchema` | `200 OK`, `400`, `404 Not Found` |
| **API-09** | `DELETE` | `/api/contacts/:id` | Ejecuta borrado lógico (`soft-delete`) del contacto de emergencia | Bearer JWT | Param `:id` | `200 OK`, `404 Not Found` |
| **API-10** | `GET` | `/api/vision/status` | Verifica disponibilidad de red hacia Google AI Studio y modelos locales sin enviar imagen | Público | — | `200 OK` |
| **API-11** | `POST` | `/api/vision/ocr-scan` | Escaneo OCR contextual de texto en imagen Base64 (Cascada 4 modelos Cloud o Local Fallback) | Opcional / Público | `ocrScanSchema` (`imagen_base64`, `tipo_superficie?`, `id_sesion?`, `force_local?`) | `200 OK`, `400 Bad Request` |
| **API-12** | `POST` | `/api/vision/describe` | Descripción multimodal de objeto principal, material, marca y color | Opcional / Público | `describeSchema` (`imagen_base64`, `id_sesion?`, `force_local?`) | `200 OK`, `400 Bad Request` |
| **API-13** | `POST` | `/api/vision/navigate` | Guía peatonal continua con 1 frame (`imagenes_base64` / `imagen_base64`), devuelve sectores cualitativos (sin metros; `distancia_m` nullable/opcional), riesgo, acción e `indicaciones_secuenciales` (2 oraciones) | Opcional / Público | `navigateSchema` (`imagen_base64`, `imagenes_base64?`, `id_sesion?`) | `200 OK`, `400 Bad Request` |
| **API-14** | `POST` | `/api/sos/dispatch` | Crea alerta SOS geolocalizada y despacha correo SMTP (`mailer.service.ts`) con geocodificación Nominatim | JWT o respaldo (`correo_usuario` + `contactos_respaldo`) | `dispatchSosSchema` (`codigo_tipo_alerta`, `latitud`, `longitud`, `precision_gps_m`, `pico_aceleracion_g?`, `correo_usuario?`, `contactos_respaldo?`) | `201 Created`, `400` |
| **API-15** | `POST` | `/api/sos/cancel` | Cancela una alerta SOS activa dentro de la ventana estricta de 10 segundos | Bearer JWT (`app.authenticate`) | `cancelSosSchema` (`id_alerta`, `metodo_cancelacion`: `'VOZ'` \| `'BOTON'`) | `200 OK`, `401`, `404`, `409 Conflict` |
| **API-16** | `GET` | `/api/vision/local-model-info` | Metadatos del motor local del servidor (`model-manifest.json`; motor embebido vigente `mlkit-dual-bundled-v2` v`7.0.0` en `version.json` y `api.ts`) | Público | — | `200 OK` |
| **API-17** | `POST` | `/api/actividad/sesion/inicio` · `/sesion/fin` · `/evento` | Telemetría fail-safe de sesiones de app (`sesiones_app`) y eventos de uso | Bearer JWT | `dispositivo`, `id_sesion_app?`, datos de evento | `200 OK` / `201 Created` |
| **API-18** | `POST` | `/api/comentarios` | Envía comentario o sugerencia desde Ajustes (`ComentarioForm.tsx` envía `{ texto }`) hacia `comentarios` | Bearer JWT | `texto`, `seccion?` (opcional, `null` por defecto) | `201 Created`, `400` |
| **API-19** | `POST` | `/api/logs` | Ingesta de errores de cliente/app hacia `registros_error` y logs diarios saneados (`config/logs.ts`) | Opcional / Público | `nivel`, `origen`, `mensaje`, `ruta?`, `modelo?`, `stack?` | `201 Created`, `400` |
| **API-20** | `GET` | `/api/admin/resumen` · `/usuarios` · `/cuenta` | KPIs ejecutivos, listado de usuarios y cuenta del administrador | Bearer JWT + `soloAdmin` | Query de paginación/filtros | `200 OK`, `401`, `403 Forbidden` |
| **API-21** | `GET` | `/api/admin/auditoria` · `/auditoria/usuarios/:id/resumen` | Bitácora de auditoría y resumen de actividad por usuario | Bearer JWT + `soloAdmin` | Param `:id` + filtros | `200 OK`, `401`, `403 Forbidden` |
| **API-22** | `GET` / `PATCH` | `/api/admin/comentarios` · `/comentarios/contadores` · `/comentarios/:id/revisado` | Bandeja de comentarios, contadores y marcado como revisado | Bearer JWT + `soloAdmin` | Param `:id` | `200 OK`, `401`, `403`, `404` |
| **API-23** | `GET` | `/api/admin/errores` · `/errores/contadores` · `/errores/:id` | Listado, contadores y detalle de errores `registros_error` | Bearer JWT + `soloAdmin` | Param `:id` + filtros | `200 OK`, `401`, `403`, `404` |

#### Ejemplos de peticiones críticas (`curl`)

```bash
# 1. Verificar disponibilidad de modelos Cloud y Locales sin enviar imagen (API-10)
curl -X GET http://localhost:3000/api/vision/status

# 2. Analizar lectura de texto OCR en imagen Base64 (API-11)
curl -X POST http://localhost:3000/api/vision/ocr-scan \
  -H "Content-Type: application/json" \
  -d '{
    "imagen_base64": "data:image/jpeg;base64,<CADENA_BASE64_JPEG>",
    "tipo_superficie": "envase"
  }'

# 3. Despachar alerta de emergencia SOS geolocalizada (API-13)
curl -X POST http://localhost:3000/api/sos/dispatch \
  -H "Authorization: Bearer <TOKEN_JWT>" \
  -H "Content-Type: application/json" \
  -d '{
    "codigo_tipo_alerta": "CAIDA_DESNIVEL",
    "latitud": -2.14891234,
    "longitud": -79.60412345,
    "precision_gps_m": 6.5,
    "pico_aceleracion_g": 3.15
  }'
```

<a id="s10-3"></a>
### 10.3 Esquema de errores

Todas las respuestas de error siguen una estructura JSON uniforme con lista diagnóstica (`diagnostics`) cuando proviene de validación Zod:

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Validación diagnóstica fallida",
  "diagnostics": [
    "La contraseña debe tener al menos 8 caracteres, una mayúscula, una minúscula y un carácter especial"
  ]
}
```

<a id="s10-4"></a>
### 10.4 Autenticación y límites de uso

- **Tokens JWT:** Firmados con algoritmo HS256 usando `JWT_SECRET` y tiempo de vida por defecto de `7d` (`JWT_EXPIRES_IN`).
- **Control de cuota de IA:** Cuando la API de Google devuelve `429 Too Many Requests` (`QUOTA_EXCEEDED`), `GeminiService` conmuta inmediatamente al siguiente modelo de la lista `GEMINI_FALLBACK_MODELS` sin penalizar al usuario.

<a id="s10-5"></a>
### 10.5 Eventos, WebSocket y colas

El sistema utiliza **Eventos Nativos del Puente Capacitor/Android (`CustomEvent` + `Plugin.notifyListeners`)** entre el motor Kotlin y el WebView React:
- `volumeKeyPressed`: Emitido por `MainActivity.kt` al presionar físicamente Subir Volumen (`UP`) o Bajar Volumen (`DOWN`) con deduplicación de `350 ms`.
- `fallDetected` / `nativeFallDetected`: Emitido por `InertialFallForegroundService.kt` al confirmar alguno de los **2 patrones biomecánicos** calibrados al 95% Apple Watch (sin Patrón C, con fallback angular suavizado sin giroscopio, asentamiento `500 ms`, inmovilidad `2200 ms` `<0.25G`/`<0.70 rad/s`, aborto por recuperación voluntaria y cambio postural `>=50°/55°`).
- `talkBackStatus`: Emitido en `MainActivity.onResume()` indicando si Android TalkBack (`isTouchExplorationEnabled`) se encuentra activo.
- `apkDownloadComplete`: Emitido por `HardwareControlsPlugin.kt` cuando `DownloadManager` finaliza la descarga de `update.apk`.

<a id="s10-6"></a>
### 10.6 Integraciones externas

1. **Google Generative Language API (`v1beta`):** `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` (modelos `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemma-4-26b-a4b-it`, `gemma-4-31b-it`).
2. **Google Play Services Auth (`com.google.android.gms:play-services-auth:21.3.0`):** Obtención nativa de `idToken` e identificador único `google_sub`.
3. **Servidor SMTP (Nodemailer `mailer.service.ts`) + OpenStreetMap Nominatim:** Geocodificación inversa (`nominatim.openstreetmap.org/reverse`) y envío de alertas SOS desde la cuenta configurada en `SMTP_USER`/`SMTP_FROM` con dirección estructurada, hora Ecuador y enlace a `https://www.google.com/maps?q={latitud},{longitud}`.

<a id="s10-7"></a>
### 10.7 Versionado y OpenAPI

El versionado de los contratos móviles y del binario APK se sincroniza automáticamente mediante `frontend/src/version.ts`, `frontend/android/app/build.gradle` (`versionCode 10075` / `versionName "1.0.75"`) y `backend/public/updates/version.json` (actualmente `1.0.75`).

[↑ Volver al índice](#toc)

---

<a id="s11"></a>
## 11. Requerimientos

Esta sección formaliza los requerimientos funcionales (RF), los requerimientos no funcionales (RNF) clasificados según la norma **ISO/IEC 25010** y las restricciones operativas del sistema.

<a id="s11-1"></a>
### 11.1 Funcionales (RF)

| ID | Requisito funcional | Módulo | Descripción | Prioridad (MoSCoW) | Estado | Verificación |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **RF-01** | Registro accesible en 2 pasos con persistencia bidireccional | `MOD-01` | Permitir el registro de datos personales (Paso 1) y contacto de emergencia (Paso 2) con entrada por voz, cálculo automático de edad desde fecha de nacimiento y conservación de datos al retroceder o avanzar. | Must | ✅ Implementado | `routes.test.ts` + `voiceBirthDateParser.test.ts` |
| **RF-02** | Autenticación real por credenciales y Google OAuth2 nativo | `MOD-01` | Autenticar usuarios contra PostgreSQL (Argon2id + JWT) o selector nativo de cuentas Google; rechazar con `401 GOOGLE_ACCOUNT_NO_PASSWORD` si una cuenta de Google intenta entrar con contraseña. | Must | ✅ Implementado | `routes.test.ts` + `sosApi.ts` + `NativeGoogleAuthPlugin.kt` |
| **RF-03** | Validación estricta y hablada de formularios y contraseña | `MOD-01` | Verificar `PASSWORD_MAX_LENGTH = 64`, sin solo espacios, detección Bloq Mayús y validadores `frontend/utils/*`, anunciando por voz al salir del campo (`onBlur`). | Must | ✅ Implementado | `passwordValidator.test.ts` |
| **RF-04** | Captura en Escáner Visual con botón físico Subir Volumen | `MOD-02` | Abrir cámara trasera en tiempo real al entrar a Escáner Visual y capturar el fotograma al presionar el botón físico `KEYCODE_VOLUME_UP`. | Must | ✅ Implementado | `HardwareControls.test.ts` + `MainActivity.kt` |
| **RF-05** | Lectura OCR contextual de texto | `MOD-02` | Identificar de qué objeto o superficie proviene el texto y leer su contenido en voz alta en máximo 40 palabras sin formato markdown. | Must | ✅ Implementado | `routes.test.ts` (`POST /api/vision/ocr-scan`) |
| **RF-06** | Descripción multimodal de objetos (VQA) | `MOD-02` | Describir el objeto principal frente a la cámara indicando qué es, su material, color dominante y marca/inscripción visible en máximo 35 palabras. | Must | ✅ Implementado | `routes.test.ts` (`POST /api/vision/describe`) |
| **RF-07** | Verificación proactiva de red y conmutación a IA Local | `MOD-02` | Validar conectividad Wi-Fi/Datos antes de capturar; si no hay internet, anunciar por Toast hablado completo con pausa de $1.2\text{ s}$ y ejecutar el motor local embebido (`LocalVisionEngine.kt`: ML Kit OCR + `YoloOnnxEngine` + respaldo TFLite) en el teléfono. | Must | ✅ Implementado | `HardwareControls.test.ts` + `VisualScannerScreen.tsx` |
| **RF-08** | Detección de obstáculos y guía peatonal continua | `MOD-03` | Capturar 1 frame (`384 px`, JPEG `0.52`) cada `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`, timeout `30000 ms`), generar `indicaciones_secuenciales` (2 oraciones cualitativas sin estimación de metros) y reproducirlas en cola doble búfer TTS con interrupción ante `ALTO` o `DETENERSE`. | Should | ✅ Implementado | `ObjectDetectionScreen.tsx` + `vision-pipeline.test.ts` |
| **RF-09** | Gestión CRUD de contactos de emergencia sincronizados | `MOD-04` | Sincronizar contactos con PostgreSQL (`GET/POST/PUT/DELETE /api/contacts`, borrado lógico `eliminado_en`), mostrando vías de alerta (`Correo electrónico: Disponible`, `WhatsApp` y `SMS: Futura actualización`) y etiquetas `sr-only` para Google Voice Access en `ContactsCrudScreen.tsx`. | Must | ✅ Implementado | `soft-delete.test.ts` + `routes.test.ts` |
| **RF-10** | Detección inercial 24/7 de caídas y alarma nativa | `MOD-04` | Monitorear acelerómetro/giroscopio calibrado al 95% Apple Watch (2 patrones biomecánicos sin Patrón C + filtro `tau = 0.18 s` + fallback angular suavizado + asentamiento `500 ms` + inmovilidad `2200 ms` + aborto voluntario); disparar alarma `STREAM_ALARM` 90%, `ToneGenerator`, TTS, `FullScreenIntent` y detención con `2x Subir Volumen`. | Must | ✅ Implementado | `InertialFallDetector.test.ts` + `InertialFallForegroundService.kt` |
| **RF-11** | Despacho de alerta SOS y ventana de cancelación de 10 s | `MOD-04` | Permitir cancelar en `SendingAlertScreen.tsx` (secuencia sin eco: habla → pitido `880 Hz` + vibración `140 ms` → escucha continua `escucharContinuo` de *"Cancelar"* + `10 s`) o `2x Subir Volumen`; tras expirar, despachar correo SMTP + Nominatim. | Must | ✅ Implementado | `routes.test.ts` (`POST /api/sos/dispatch` y `/cancel`) + `voz.test.ts` |
| **RF-12** | Coexistencia sin colisión con TalkBack y voz fluida sin deletreo | `MOD-05` | Lectura automática ordenada por pantalla (`useLecturaAutomatica.ts` + `textosPantalla.ts`), pausa automática del micrófono mientras habla la app (`VoiceEngine.ts`), palabra de activación fija `"Asistente"` y normalización anti-deletreo para evitar deletreo robótico. | Must | ✅ Implementado | `VoiceEngine.ts` + `lecturaPantalla.test.tsx` + `HardwareControlsPlugin.kt` |
| **RF-13** | Auto-actualización OTA obligatoria y permisos de arranque | `MOD-05` | Detectar nuevas versiones en `/api/app/latest-version`, descargar/instalar el nuevo APK (`versionCode 10075`; bloquea sin `X` en APK nativo y se omite en web salvo `?previewUpdateModal=1`) y solicitar permisos críticos (`requestStartupPermissions`). | Should | ✅ Implementado | `UpdateNotificationModal.tsx` + `HardwareControlsPlugin.kt` + `build-apk.mjs` |

<a id="s11-2"></a>
### 11.2 No funcionales (RNF)

| ID | Categoría ISO/IEC 25010 | Requisito no funcional | Métrica / Criterio de aceptación verificable |
| :--- | :--- | :--- | :--- |
| **RNF-01** | Eficiencia de desempeño | Control de cuota y latencia en guía peatonal | Ciclo de `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`) con 1 frame de `384 px` (JPEG `0.52`), timeout `30000 ms` en cliente y `PHRASE_GAP_MS = 250 ms` en cola doble búfer TTS. |
| **RNF-02** | Fiabilidad / Disponibilidad | Tolerancia a fallos en visión asistiva | Cascada de 4 modelos cloud de alta cuota (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`) con timeouts diferenciados (`12000`/`18000`/`6000 ms`), 1 reintento `350 ms` en `503`, cooldown exclusivo en `429` y conmutación offline al motor embebido `mlkit-dual-bundled-v2` (ONNX YOLOv8 + ML Kit) en Escáner Visual. |
| **RNF-03** | Usabilidad / Accesibilidad | Sincronización de locuciones de voz | Ningún aviso de Toast debe ser interrumpido por otra locución; espera obligatoria de evento `UtteranceProgressListener.onDone` más $1.2\text{ s}$ de margen. |
| **RNF-04** | Seguridad | Protección criptográfica y autorización por objeto | Contraseñas almacenadas con Argon2id y verificación estricta de `id_usuario` en todas las rutas de contactos y alertas SOS (anti-BOLA). |
| **RNF-05** | Mantenibilidad | Integridad del modelo de datos | Esquema PostgreSQL en 3FN sin borrado físico en tablas críticas (`usuarios`, `contactos_emergencia`). |

<a id="s11-3"></a>
### 11.3 Restricciones

- **RES-01:** La intercepción de botones físicos de volumen (`dispatchKeyEvent`) y el servicio inercial en segundo plano requieren ejecución sobre el contenedor nativo Android (`com.tesis.asistente`).
- **RES-02:** El repositorio Git excluye archivos binarios mayores a $100\text{ MB}$ (`android-tools/`, `*.apk`) mediante `.gitignore`.

<a id="s11-4"></a>
### 11.4 Matriz de trazabilidad

La matriz completa que vincula Objetivos → RF → HU → CU → Módulo → Endpoint → Prueba Automatizada se encuentra detallada en el [Anexo A](#sA).

[↑ Volver al índice](#toc)

---

<a id="s12"></a>
## 12. Historias de usuario

Esta sección documenta las historias de usuario principales y sus criterios de aceptación formales en sintaxis **Gherkin**.

<a id="s12-1"></a>
### 12.1 Épicas e historias

| ID | RF | Historia de usuario | Prioridad |
| :--- | :--- | :--- | :--- |
| **HU-01** | `RF-01` | **Como** persona con discapacidad visual, **quiero** que los datos que llené en el Paso 1 y Paso 2 del registro se mantengan intactos si retrocedo con la flecha hacia atrás, **para** no tener que dictar ni escribir toda mi información nuevamente. | Alta |
| **HU-02** | `RF-04`, `RF-05`, `RF-06` | **Como** persona no vidente, **quiero** capturar lo que está frente a mi cámara presionando el botón físico de Subir Volumen tanto en *Leer texto* como en *Describir objeto*, **para** escuchar el contenido sin tener que buscar un botón visual en la pantalla. | Alta |
| **HU-03** | `RF-07`, `RF-12` | **Como** usuario móvil sin cobertura de internet, **quiero** que el escáner visual verifique la red antes de tomar la foto, me avise con un Toast hablado completo sin cortarse y active el modelo de IA local de mi teléfono, **para** seguir leyendo textos y describiendo objetos de forma fluida y sin deletreo robótico. | Alta |
| **HU-04** | `RF-10`, `RF-11` | **Como** usuario en desplazamiento, **quiero** que la aplicación detecte si sufro una caída brusca y me otorgue 10 segundos para cancelarla antes de enviar un correo SOS con mi ubicación GPS a mi contacto de emergencia, **para** recibir auxilio real sin generar falsas alarmas. | Alta |

<a id="s12-2"></a>
### 12.2 Criterios de aceptación (Gherkin)

```gherkin
Característica: Escáner Visual Híbrido con verificación proactiva de red y modelo de IA local (HU-02, HU-03)

  Escenario: Detección proactiva de falta de internet antes de tomar fotografía
    Dado que el usuario tiene el Wi-Fi y los datos móviles apagados en su teléfono
    Cuando ingresa a la pantalla de "Escáner visual"
    Entonces la aplicación pronuncia la instrucción de captura inicial
    Y verifica el estado de red sin necesidad de enviar un fotograma a la nube
    Y muestra y pronuncia hasta el final el Toast "Sin conexión a internet. Se entrará en ejecución modelo de IA local. Presiona el botón de subir volumen para tomar la foto."
    Y espera 1.2 segundos de pausa antes de habilitar la captura

  Escenario: Captura y descripción de objeto con modelo de IA local sin deletreo
    Dado que el "Escáner visual" se encuentra en estado "IA Local Activa" y en la pestaña "Describir objeto"
    Cuando el usuario presiona una vez el botón físico de Subir Volumen
    Entonces el sistema captura un único fotograma de la cámara en vivo
    Y ejecuta la inferencia local con LocalVisionEngine.kt (YoloOnnxEngine yolov8l_seg + yolov8m_oiv7 y respaldo ML Kit/TFLite)
    Y pronuncia en voz fluida en español qué objeto es, su material, color e inscripción sin deletrear letras mayúsculas

Característica: Ventana de cancelación de 10 segundos en Alerta SOS (HU-04)

  Escenario: Cancelación exitosa dentro de los 10 segundos
    Dado que se ha creado una alerta SOS en estado "PENDIENTE"
    Cuando el usuario envía la solicitud de cancelación por voz o botón a los 6 segundos
    Entonces el servidor actualiza el estado de la alerta a "CANCELADA" con código HTTP 200

  Escenario: Intento de cancelación fuera de la ventana de 10 segundos
    Dado que han transcurrido más de 10 segundos desde la creación de la alerta SOS
    Cuando el usuario intenta cancelar la alerta
    Entonces el servidor rechaza la operación con código HTTP 409 "CANCEL_WINDOW_EXPIRED"
```

[↑ Volver al índice](#toc)

---

<a id="s13"></a>
## 13. Casos de uso

Esta sección modela los casos de uso del sistema mediante un diagrama de actores e interacciones y su especificación técnica detallada.

<a id="s13-1"></a>
### 13.1 Diagrama de casos de uso

```mermaid
flowchart LR
    classDef actorNode fill:#e2e8f0,stroke:#334155,color:#0f172a;
    classDef ucNode fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef extNode fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    U(["Actor: Persona con Discapacidad Visual"]):::actorNode
    C(["Actor: Contacto de Emergencia"]):::actorNode

    subgraph Sistema["Sistema Asistente Visual y SOS"]
        CU01(["CU-01: Registrarse en 2 pasos con voz y persistencia"]):::ucNode
        CU02(["CU-02: Escanear texto u objeto con botón Subir Volumen"]):::ucNode
        CU03(["CU-03: Conmutar a Modelo de IA Local sin internet"]):::extNode
        CU04(["CU-04: Gestionar contactos de emergencia"]):::ucNode
        CU05(["CU-05: Despachar o cancelar Alerta SOS (10s)"]):::ucNode
    end

    U --> CU01
    U --> CU02
    U --> CU04
    U --> CU05
    CU02 -.->|"extend: sin conexión a internet"| CU03
    CU05 -->|"Notificación SMTP con GPS"| C
```
*Leyenda: Diagrama de casos de uso principales del sistema.*

<a id="s13-2"></a>
### 13.2 Especificación de casos de uso

| ID | Caso de Uso | Actor Primario | Precondiciones | Flujo Principal | Flujos Alternos / Excepciones | Postcondiciones | Reglas |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **CU-01** | Registrarse en 2 pasos con voz | Persona con Discapacidad Visual | Aplicación instalada; sin sesión activa. | 1. Llena Paso 1 por teclado o micrófono.<br/>2. Avanza a Paso 2 y registra contacto de emergencia.<br/>3. Envía `POST /api/auth/register`. | Si retrocede del Paso 2 al Paso 1, `localStorage` restaura todos los campos llenados en ambos pasos. | Usuario, configuración y contacto creados en PostgreSQL; sesión JWT iniciada. | `BR-05` |
| **CU-02** | Escanear texto u objeto con Subir Volumen | Persona con Discapacidad Visual | Cámara con permisos concedidos. | 1. Abre Escáner Visual.<br/>2. Selecciona *Leer texto* o *Describir objeto*.<br/>3. Presiona Subir Volumen.<br/>4. Escucha el resultado procesado por la cascada cloud (`gemini-3.1-flash-lite` .. `gemma-4-31b-it`). | Si el modelo primario falla por cuota (`429`) o timeout (`12000 ms` / `18000 ms` / `6000 ms`), `GeminiService` reintenta en `503` tras `350 ms` y rota por los modelos de respaldo. | Resultado leído en voz alta y registrado en `escaneos_visuales`. | `BR-06` |
| **CU-03** | Conmutar a IA Local sin internet | Persona con Discapacidad Visual / Sistema | Sin conexión Wi-Fi ni datos móviles. | 1. `checkInternetStatus()` detecta `online: false` y activa `isLocalAiMode` en silencio.<br/>2. Al presionar Subir Volumen, pronuncia el Toast completo + pausa de $1.2\text{ s}$ y ejecuta `analyzeImageOffline` (`LocalVisionEngine.kt`: ML Kit OCR + `YoloOnnxEngine` + respaldo TFLite). | Si recupera internet, el monitor restaura automáticamente el modo en la nube. | Lectura OCR o descripción de objeto ejecutada 100% en el teléfono. | `BR-06` |
| **CU-05** | Despachar o cancelar Alerta SOS | Persona con Discapacidad Visual | Detección de caída (2 patrones 95% Apple Watch) o activación manual; contactos registrados. | 1. Suena alarma nativa (`STREAM_ALARM` 90%, `ToneGenerator`, TTS) y abre `SendingAlertScreen` (secuencia sin eco → escucha continua `escucharContinuo` de *"Cancelar"* + `10 s` + botón `w-72 h-72`).<br/>2. Si no se cancela, invoca `POST /api/sos/dispatch`.<br/>3. Envía correo SMTP + Nominatim + Google Maps. | Si presiona `2x Subir Volumen`, dice *"Cancelar"* o pulsa el botón antes de 10 s (`POST /api/sos/cancel`), la alerta pasa a `CANCELADA`. | Alerta y notificaciones persistidas y auditadas en PostgreSQL. | `BR-03`, `BR-04` |

[↑ Volver al índice](#toc)

---

<a id="s14"></a>
## 14. Experiencia de usuario, guía de estilos y navegación

Esta sección describe los principios de diseño accesible implementados, los tokens de color de alto contraste, la topología de navegación entre las 18 rutas/pantallas y el recorrido del usuario.

<a id="s14-1"></a>
### 14.1 Principios y guía de estilos

1. **Alto contraste cálido anti-deslumbramiento:** Para usuarios con baja visión residual o fotofobia, se utiliza una paleta sobre fondo crema cálido (`#FAF8F5` / `#ECE8DD`) con tipografía azul marino profundo (`#1C2B38`) y acento institucional azul petróleo (`#2B5784`), superando la relación de contraste **WCAG AAA ($> 7:1$)**.
2. **Simetría y jerarquía visual clara:** Iconos de pestañas dimensionados simétricamente (`w-5 h-5` en `VisualScannerScreen.tsx`) y tarjetas de estado de vías de alerta con píldoras semánticas (`Disponible` en verde esmeralda vs. `No disponible` en gris neutro).
3. **Cero interferencia con TalkBack y compatibilidad Google Voice Access:** Silenciado de `onFocus` redundantes, lectura automática ordenada al entrar a cada pantalla (`useLecturaAutomatica.ts` + `textosPantalla.ts`, con pausa automática del micrófono al hablar en `VoiceEngine.ts` y botón parlante en `ScreenHeader.tsx`), botón **Tutorial** en `HomeScreen.tsx` (al entrar solo pregunta *"¿Qué quieres hacer?"*), eliminación de *wake word* y selector de sección (`SettingsScreen.tsx`, `ComentarioForm.tsx`) y etiquetas `aria-label` + `title` + `<span className="sr-only">` en `ContactsCrudScreen.tsx` para Google Voice Access.

<a id="s14-2"></a>
### 14.2 Tokens de diseño y accesibilidad

| Token / Propiedad | Valor hexadecimal / CSS | Uso en componentes |
| :--- | :--- | :--- |
| **Superficie Primaria** | `#FAF8F5` / `#FFFFFF` | Fondo general de pantallas y tarjetas de contenido. |
| **Superficie Secundaria / Bordes** | `#ECE8DD` / `#D8D2C2` | Contenedores de pestañas y bordes de alta visibilidad (`border-2`). |
| **Texto Principal** | `#1C2B38` | Títulos (`font-black`) y resultados de lectura del escáner. |
| **Acento Primario** | `#2B5784` | Botones primarios, pestañas activas e indicadores de voz. |
| **Semáforo de Estados** | Éxito `#16A34A` · Advertencia `#D97706` · Error/SOS `#DC2626` | Píldoras de estado, alertas SOS y notificaciones `ToastProvider`. |

<a id="s14-3"></a>
### 14.3 Topología de pantallas y navegación

El siguiente diagrama modela el grafo de navegación real definido en [`frontend/src/App.tsx`](frontend/src/App.tsx):

```mermaid
flowchart TD
    classDef pub fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef priv fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef sos fill:#fee2e2,stroke:#dc2626,color:#0f172a;

    ROOT["/ (RootRedirect)"] -->|"No autenticado"| LOGIN["/login (LoginScreen)"]:::pub
    ROOT -->|"Autenticado"| HOME["/inicio (HomeScreen)"]:::priv

    LOGIN -->|"Crear cuenta"| REG1["/registro (RegisterStep1Screen)"]:::pub
    REG1 <-->|"Persistencia localStorage"| REG2["/registro-contacto (RegisterStep2EmergencyScreen)"]:::pub
    REG2 -->|"Registro exitoso"| HOME
    LOGIN -->|"Login exitoso / Google OAuth"| HOME

    HOME --> DET["/deteccion (ObjectDetectionScreen)"]:::priv
    HOME --> SCAN["/escaner (VisualScannerScreen)"]:::priv
    HOME --> CONT["/contactos (ContactsCrudScreen)"]:::priv
    HOME --> SET["/ajustes (SettingsScreen)"]:::priv
    HOME --> PRAC["/practica-voz (VoicePracticeScreen)"]:::priv
    HOME --> HIST["/historial (HistoryScreen)"]:::priv

    LOGIN -->|"Rol ADMIN (soloAdmin / esAdmin.ts)"| ADM["/admin/* (Resumen, Auditoria, Comentarios, Errores, Cuenta)"]:::pub

    HOME -->|"Caída 2 patrones 95% o Tarjeta SOS"| SOS_WAIT["/sos (SendingAlertScreen - w-72 h-72 - 10s)"]:::sos
    SOS_WAIT -->|"Expiran 10s"| SOS_SENT["/alerta-enviada (AlertSentScreen)"]:::sos
    SOS_WAIT -->|"Cancelar <= 10s o 2x Vol+"| HOME
```
*Leyenda: Topología de rutas públicas y administrativas conectadas a PostgreSQL (azul), rutas protegidas bajo `AppLayout` sin píldora flotante SOS (verde) y flujo de emergencia SOS (rojo).*

<a id="s14-4"></a>
### 14.4 Recorrido de usuario

```mermaid
journey
    title Recorrido de una persona con discapacidad visual usando el Escáner Visual y SOS
    section Ingreso y Configuración
      Abre la app con TalkBack activo: 5: Usuario
      Completa registro Paso 1 y Paso 2 por voz: 5: Usuario
    section Escáner Visual Con y Sin Internet
      Entra a Escáner Visual y escucha instrucción: 5: Usuario
      Presiona Subir Volumen y lee texto con Gemini: 5: Usuario, Sistema
      Pierde internet y escucha Toast completo sin cortarse: 5: Usuario, Sistema
      Presiona Subir Volumen y describe objeto con IA Local: 5: Usuario, Sistema
    section Seguridad ante Caída
      Sufre tropiezo y se activa alerta con cuenta regresiva 10s: 4: Sistema
      Contacto familiar recibe correo SOS con ubicación GPS: 5: Familiar, Sistema
```
*Leyenda: Mapa de experiencia del usuario (`journey`) a lo largo de los tres escenarios clave.*

<a id="s14-5"></a>
### 14.5 Wireframes y capturas

Las vistas implementadas siguen un diseño móvil vertical (`max-w-md mx-auto`) con barra de navegación inferior persistente (`AppLayout.tsx`, de la cual se removió el botón flotante tipo píldora `SOS` manteniendo la tarjeta principal y el botón **Tutorial** en `HomeScreen.tsx`), botón rojo central ampliado (`w-72 h-72`) con escucha continua `escucharContinuo` en `SendingAlertScreen.tsx`, visor en `VisualScannerScreen.tsx` (`● IA Activa` verde / `● IA Local Activa` ámbar / `○ Iniciando...`) y en `ObjectDetectionScreen.tsx` (`● Gemini IA activa` / `● Analizando ruta...` / `● Bloqueado (Sin red)` / `○ Listo (Vol+ inicia)`), además de lectura automática con resumen diario en `HistoryScreen.tsx` (`getTextoHistorial`) y acciones accesibles `sr-only` en `ContactsCrudScreen.tsx`. El módulo administrativo (`/admin/*`) incorpora vistas de escritorio/móvil (`ResumenScreen`, `AuditoriaScreen`, `ComentariosScreen`, `ErroresScreen`, `ErrorDetalleScreen`, `CuentaScreen`) conectadas a PostgreSQL vía `adminApi.ts`, además de `ComentarioForm.tsx` simplificado (`{ texto }`) en Ajustes (sin selector de sección ni configuración de palabra de activación).

[↑ Volver al índice](#toc)

---

<a id="s15"></a>
## 15. Flujos operacionales, estados y recorrido de datos

Esta sección presenta los diagramas de comportamiento del sistema: el flujo operacional principal, las máquinas de estados de las entidades centrales, la secuencia transaccional end-to-end y el diagrama de flujo de datos (DFD).

<a id="s15-1"></a>
### 15.1 Flujo de negocio principal

```mermaid
flowchart TD
    classDef start fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef proc fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef dec fill:#fef3c7,stroke:#d97706,color:#0f172a;
    classDef ia fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    A["Inicio de Sesión / Apertura de App"]:::start --> B{"¿Existe versión superior en /api/app/latest-version?"}:::dec
    B -->|"Sí (mandatory: true)"| C["Muestra Modal Obligatorio y Descarga APK"]:::proc
    B -->|"No"| D["Solicita permisos arranque y activa InertialFallForegroundService 24/7"]:::proc
    D --> E{"¿Acción del Usuario o Evento Sensor?"}:::dec
    E -->|"Abre Escáner Visual"| F["Inicia Cámara Trasera + Verifica Conectividad"]:::proc
    F --> G["Captura con Subir Volumen -> Cascada 4 Modelos Cloud o Motor Embebido ONNX/ML Kit"]:::ia
    G --> H["Normaliza Texto Anti-Deletreo y Habla Resultado"]:::proc
    E -->|"Caída (2 patrones 95% + 2.2s) o Tarjeta SOS"| I["Alarma Nativa + Secuencia Sin Eco + Cancelar Continuo 10s -> SMTP + Nominatim"]:::proc
```
*Leyenda: Flujo operacional integrado desde la apertura de la aplicación hasta la ejecución de visión asistiva y emergencias.*

<a id="s15-2"></a>
### 15.2 Máquina de estados

El siguiente diagrama `stateDiagram-v2` modela el ciclo de vida de una entidad `Alerta` en la base de datos:

```mermaid
stateDiagram-v2
    [*] --> PENDIENTE : Detección de caída (2 patrones 95%) o Botón de Pánico
    PENDIENTE --> CANCELADA : POST /api/sos/cancel (elapsedMs <= 10000ms) o 2x Subir Volumen / Cancelar continuo
    PENDIENTE --> ENVIADA : Despacho SMTP exitoso (mailer.service.ts + Nominatim)
    PENDIENTE --> FALLIDA : Sin contactos con correo o error total de transporte
    CANCELADA --> [*]
    ENVIADA --> [*]
    FALLIDA --> [*]
```
*Leyenda: Máquina de estados de la entidad `Alerta` (`schema.prisma`).*

<a id="s15-3"></a>
### 15.3 Secuencia end-to-end

El siguiente diagrama de secuencia muestra el flujo completo de creación, intento de cancelación y despacho de una alerta SOS con persistencia y auditoría:

```mermaid
sequenceDiagram
    autonumber
    actor U as Persona No Vidente
    participant APP as Frontend React + Capacitor
    participant API as Backend Fastify (/api/sos)
    participant DB as PostgreSQL (Prisma)
    participant SMTP as Servidor Correo SMTP
    actor C as Contacto de Emergencia

    U->>APP: Caída confirmada (2 patrones 95% + 2.2s) o Tarjeta SOS
    APP->>APP: Alarma STREAM_ALARM 90% + Secuencia sin eco + escucharContinuo ("Cancelar") 10s
    alt Usuario no cancela en 10 segundos (ni 2x Subir Volumen)
        APP->>API: POST /api/sos/dispatch (JWT o correo_usuario + contactos_respaldo + GPS)
        API->>DB: Valida JWT (o resuelve correo_usuario) y recupera contactos activos
        critical Persistencia y Despacho SOS
            API->>DB: INSERT en alertas (estado = PENDIENTE)
            loop Por cada contacto activo con correo
                API->>DB: INSERT en notificaciones (canal = CORREO; WHATSAPP/SMS NO_IMPLEMENTADO_PROD)
                API->>SMTP: Nominatim reverse geocode + sendMail(HTML Google Maps, hora Ecuador)
                SMTP-->>C: Recibe Correo de Emergencia SOS
                API->>DB: INSERT en intentos_notificacion (estado = ENVIADO)
            end
            API->>DB: UPDATE alertas SET estado = ENVIADA
            API->>DB: INSERT en logs_auditoria (categoria = SOS_ALERTA)
        end
        API-->>APP: 201 Created (estado_alerta: ENVIADA)
    else Usuario intenta cancelar tras el despacho
        U->>APP: Presiona Cancelar Alerta
        APP->>API: POST /api/sos/cancel (Bearer JWT, id_alerta)
        API->>DB: Consulta fecha_creacion de alerta
        alt elapsedMs <= 10000 ms
            API->>DB: UPDATE alertas SET estado = CANCELADA
            API-->>APP: 200 OK
        else elapsedMs > 10000 ms
            API-->>APP: 409 Conflict (CANCEL_WINDOW_EXPIRED)
        end
    end
```
*Leyenda: Secuencia transaccional end-to-end del módulo de emergencias SOS.*

<a id="s15-4"></a>
### 15.4 Flujo de datos (DFD)

```mermaid
flowchart LR
    classDef ext fill:#e2e8f0,stroke:#334155,color:#0f172a;
    classDef proc fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef store fill:#fef3c7,stroke:#d97706,color:#0f172a;

    CAM["Sensor Cámara / Micrófono"]:::ext -->|"Stream de video / voz"| P1("P1: Captura y Preprocesamiento Móvil"):::proc
    P1 -->|"JPEG Base64 (<=960px)"| P2("P2: Orquestador de Visión Híbrido"):::proc
    P2 -->|"Texto natural normalizado"| TTS["Altavoz Android TTS"]:::ext
    P2 -->|"Metadatos de escaneo"| D1[("D1: Tabla escaneos_visuales")]:::store

    IMU["Acelerómetro + GPS"]:::ext -->|"Vector G + Coordenadas"| P3("P3: Motor de Emergencias SOS"):::proc
    D2[("D2: Tabla contactos_emergencia")]:::store -->|"Destinatarios activos"| P3
    P3 -->|"Registro de alerta e intentos"| D3[("D3: Tablas alertas / notificaciones")]:::store
    P3 -->|" eventos JSON"| D4[("D4: Tabla logs_auditoria")]:::store
```
*Leyenda: Diagrama de Flujo de Datos (DFD) mostrando la circulación de información entre sensores, procesos y almacenes.*

<a id="s15-5"></a>
### 15.5 Diagramas complementarios

La jerarquía de clases y servicios del dominio sigue la estructura documentada en la [Sección 6.4](#s6-4).

[↑ Volver al índice](#toc)

---

<a id="s16"></a>
## 16. Seguridad y privacidad

Esta sección documenta el modelo de amenazas, los controles de defensa en profundidad realmente implementados en el código, la criptografía aplicada y el tratamiento de datos personales.

<a id="s16-1"></a>
### 16.1 Modelo de amenazas (STRIDE)

| Activo | Amenaza (STRIDE) | Vector de ataque | Mitigación implementada en código | Estado |
| :--- | :--- | :--- | :--- | :--- |
| **Credenciales de usuario** | *Information Disclosure* | Robo de base de datos, diccionario o login manual con cuenta Google sin password | Hash **Argon2id** (`auth.service.ts`), `passwordValidator.ts` (`PASSWORD_MAX_LENGTH = 64`, rechazo de solo espacios, detección Bloq Mayús) y rechazo `401 GOOGLE_ACCOUNT_NO_PASSWORD` si `password_hash = null`. | 🟢 Implementado |
| **Contactos de emergencia y Alertas** | *Tampering* / *Elevation of Privilege* (BOLA) | Un usuario autenticado intenta modificar, borrar o cancelar recursos de otro `id_usuario` | Verificación obligatoria de propiedad (`contacto.id_usuario !== id_usuario` y `alerta.id_usuario !== id_usuario`) en `contacts.service.ts` y `sos.service.ts` (`POST /api/sos/cancel` exige `app.authenticate`). | 🟢 Implementado |
| **Clave API de Google AI Studio** | *Information Disclosure* | Extracción de clave API desde el bundle del APK móvil | La clave `GEMINI_API_KEY` reside exclusivamente en `backend/.env`; la app móvil invoca `/api/vision/*` o el motor local embebido `LocalVisionEngine.kt` (`ONNX Runtime` + `ML Kit`). | 🟢 Implementado |
| **Integridad de evidencia de alertas** | *Repudiation* | Eliminación maliciosa de contactos o historial de emergencias | Política de `soft-delete` (`eliminado_en`) verificada por tests unitarios y registro en `logs_auditoria`. | 🟢 Implementado |
| **Endpoint de Visión Base64** | *Denial of Service* (DoS) | Envío de payloads gigantes o agotamiento de cuota de IA | Límite `bodyLimit: 10MB` en Fastify, redimensionado a $960\text{ px}$ (JPEG `0.85`) en Escáner y $384\text{ px}$ (JPEG `0.52`, `1` frame cada `3.5 s`) en Detección de Objetos, timeouts diferenciados (`12s`/`18s`/`6s`) en `GeminiService` y fallback local automático. | 🟢 Implementado |

<a id="s16-2"></a>
### 16.2 Defensa en profundidad (Zero-Trust)

1. **Capa Cliente Móvil:** Validación preventiva de formularios, recorte y compresión de imágenes antes del transporte, y almacenamiento aislado de tokens.
2. **Capa Transporte y Perímetro Fastify:** Control de CORS (`@fastify/cors`), límite estricto de tamaño de payload (`10 MB`) y verificación de firma JWT (`app.authenticate`).
3. **Capa Aplicación (Zod + Servicios):** Validación sintáctica y semántica con esquemas `zod` (`auth.schema.ts`, `contacts.schema.ts`, `sos.schema.ts`, `vision.schema.ts`).
4. **Capa Persistencia (Prisma + PostgreSQL):** Consultas parametrizadas libres de inyección SQL y restricciones de integridad referencial.

<a id="s16-3"></a>
### 16.3 Autenticación y autorización

- **Hashing:** `argon2` (`^0.41.1`) contra PostgreSQL real desde `frontend/src/core/api/sosApi.ts` (sin login ficticio).
- **Tokens de sesión y respaldo SOS:** JWT firmado con `JWT_SECRET` (mínimo 16 caracteres validados por `env.ts`), conteniendo `{ id_usuario, correo, rol }`. `POST /api/sos/cancel` mantiene `app.authenticate`; `POST /api/sos/dispatch` admite JWT o respaldo por `correo_usuario` + `contactos_respaldo` para emergencias si expiró el token.
- **Cuentas Google y OAuth2 Nativo:** `NativeGoogleAuthPlugin.kt` utiliza `GoogleSignInClient` nativo de Android; si una cuenta registrada con Google (`google_sub`, `password_hash = null`) intenta entrar con contraseña manual, el backend devuelve `HTTP 401` (`code: 'GOOGLE_ACCOUNT_NO_PASSWORD'`).
- **Permisos nativos al arranque (`HardwareControlsPlugin.requestStartupPermissions`):** Solicita `POST_NOTIFICATIONS`, `CAMERA`, `RECORD_AUDIO`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, verifica GPS activo, solicita `SYSTEM_ALERT_WINDOW` (*Mostrar sobre otras apps* por versión de APK) y exención de optimización de batería (`ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`).

<a id="s16-4"></a>
### 16.4 Datos sensibles, secretos y cifrado

- Todos los secretos se inyectan mediante variables de entorno en `backend/.env` (excluido en `.gitignore`).
- Ninguna clave privada ni credencial SMTP se expone en el código fuente del frontend ni dentro del APK compilado.

<a id="s16-5"></a>
### 16.5 Privacidad y cumplimiento normativo

En concordancia con los principios de la **Ley Orgánica de Protección de Datos Personales (LOPDP - Ecuador)**:
- **Minimización de datos:** Las fotografías capturadas por el escáner visual se procesan en memoria volátil y **nunca se almacenan como imágenes** en la base de datos.
- **Consentimiento y finalidad:** Las coordenadas GPS se recolectan y transmiten únicamente cuando se dispara un evento de emergencia SOS hacia los contactos registrados voluntariamente por el titular.

<a id="s16-6"></a>
### 16.6 Cadena de suministro

- Dependencias bloqueadas mediante `package-lock.json` tanto en `backend/` como en `frontend/`.
- Modelos locales embebidos (`yolov8l_seg.onnx`, `yolov8m_oiv7.onnx`, `efficientnet_lite2.tflite`) empacados directamente en `frontend/android/app/src/main/assets/models/` y declarados como `mlkit-dual-bundled-v2` (`v7.0.0`, `bundled: true`) en `backend/public/updates/version.json` y `frontend/src/config/api.ts` (respaldo histórico de catálogo en `backend/src/modules/vision/models/model-manifest.json`).

<a id="s16-7"></a>
### 16.7 Seguridad específica de IA

- **Prevención de inyección de prompts visuales y verbosidad:** Los prompts del sistema (`OCR_SYSTEM_PROMPT`, `DESCRIBE_SYSTEM_PROMPT` y guía peatonal JSON) restringen la salida, `gemini.service.ts` filtra bloques de razonamiento interno (`!p?.thought`) con `temperature: 0.2` (y `thinkingConfig: { thinkingLevel: 'MINIMAL' }` en `gemma-4-*`), y `vision.service.ts` valida y normaliza la respuesta con Zod (`navigationAnalysisSchema`) y parser tolerante a preámbulos de Gemma 4.

<a id="s16-8"></a>
### 16.8 Divulgación responsable

Cualquier hallazgo de seguridad o vulnerabilidad debe reportarse de forma privada a través de los *Issues* del repositorio oficial del proyecto (`tesis_asistente`) antes de su divulgación pública.

[↑ Volver al índice](#toc)

---

<a id="s17"></a>
## 17. Calidad y pruebas

Esta sección detalla la pirámide de pruebas automatizadas implementada, los comandos de ejecución y el pipeline de validación y empaquetado.

<a id="s17-1"></a>
### 17.1 Estrategia de pruebas

El proyecto cuenta con **37 pruebas automatizadas activas en Backend** y **9 suites / 76 casos en Frontend** (`100% PASS`) con **Vitest**:

| Capa | Suite / Archivo de prueba | Nº de Tests | Qué verifica exactamente | Comando / Estado |
| :--- | :--- | :---: | :--- | :--- |
| **Unidad (Backend)** | `backend/test/unit/schema-integrity.test.ts` | `6` | Existencia y estructura 3FN de los 24 modelos Prisma y sus relaciones. | `cd backend && npm test` (`PASS`) |
| **Unidad (Backend)** | `backend/test/unit/soft-delete.test.ts` | `3` | Garantía de que el borrado de usuarios y contactos ejecuta `UPDATE` (`eliminado_en`) y nunca `DELETE` físico. | `cd backend && npm test` (`PASS`) |
| **Unidad (Backend)** | `backend/test/unit/vision-pipeline.test.ts` | `3` | Pipeline de visión, esquema de navegación (`indicaciones_secuenciales`) y lógica de cascada/fallback. | `cd backend && npm test` (`PASS`) |
| **Unidad (Backend)** | `backend/test/unit/admin-panel.test.ts` | `5` | Guardia `soloAdmin`, saneamiento `sanear.ts`, endpoints `/api/admin/*`, `/api/actividad/*`, `/api/comentarios` y `/api/logs`. | `cd backend && npm test` (`PASS`) |
| **Integración / Contratos API** | `backend/test/integration/routes.test.ts` | `20` | Flujos completos de `/health`, `/api/auth/*` (incluyendo `GOOGLE_ACCOUNT_NO_PASSWORD`), `/api/contacts/*`, `/api/sos/*` (ventana 10 s y respaldo) y `/api/vision/*`. | `cd backend && npm test` (`PASS`) |
| **UI Admin (Frontend)** | `frontend/src/test/admin.test.tsx` | `14` | Panel Administrativo `/admin/*` conectado a `adminApi.ts` y guarda `esAdmin`. | `cd frontend && npm test` (`PASS`) |
| **Unidad (Frontend)** | `frontend/src/test/InertialFallDetector.test.ts` | `8` | Detección inercial 95% Apple Watch (2 patrones, regresión rotación 90°, aborto voluntario y `cooldown`). | `cd frontend && npm test` (`PASS`) |
| **Unidad (Frontend)** | `frontend/src/test/voiceBirthDateParser.test.ts` | `11` | Conversión de fechas dictadas por voz en español a `DD/MM/AAAA` y cálculo exacto de edad. | `cd frontend && npm test` (`PASS`) |
| **Unidad (Frontend)** | `frontend/src/test/passwordValidator.test.ts` | `6` | Reglas de complejidad, `PASSWORD_MAX_LENGTH = 64` y mensajes diagnósticos por voz. | `cd frontend && npm test` (`PASS`) |
| **Unidad (Frontend)** | `frontend/src/test/VoiceIntentRouter.test.ts` | `7` | Reconocimiento de comandos de voz con palabra de activación fija `"Asistente"`. | `cd frontend && npm test` (`PASS`) |
| **Integración Puente Nativo** | `frontend/src/test/HardwareControls.test.ts` | `6` | Detección TalkBack, servicio de caídas, háptica, deduplicación de volumen y puente local. | `cd frontend && npm test` (`PASS`) |
| **Componentes UI** | `frontend/src/test/components.test.tsx` | `4` | Renderizado accesible, botón Tutorial en `HomeScreen`, `SettingsScreen` y alerta `SendingAlertScreen`. | `cd frontend && npm test` (`PASS`) |
| **Lectura y Voz Pantallas** | `frontend/src/test/lecturaPantalla.test.tsx` | `12` | `useLecturaAutomatica`, `textosPantalla.ts` y pausa de reconocimiento al hablar en `VoiceEngine`. | `cd frontend && npm test` (`PASS`) |
| **Servicio Voz** | `frontend/src/test/voz.test.ts` | `8` | Servicio `services/voz.ts` (`@capacitor-community/speech-recognition`, `escucharContinuo` y `esComandoCancelar`). | `cd frontend && npm test` (`PASS`) |

<a id="s17-2"></a>
### 17.2 Cobertura y umbrales

- **Resultado real verificado (Backend):** **`37/37 passed`** en **`5` archivos** (`schema-integrity.test.ts` 6, `soft-delete.test.ts` 3, `vision-pipeline.test.ts` 3, `admin-panel.test.ts` 5, `routes.test.ts` 20).
- **Resultado real verificado (Frontend):** **`9` suites / `76` casos** ejecutados vía `node ./scripts/run-vitest.mjs run` (`TD-TEST-01` resuelto): **`9/9` suites pasan (`76/76 passed`, `0 failed`)**.

<a id="s17-3"></a>
### 17.3 Pruebas no funcionales

- **Pruebas en dispositivo físico real:** Verificación funcional, acústica y háptica sobre **Samsung Galaxy S24 Ultra** validando coexistencia con TalkBack, captura con botón físico de Subir Volumen, alarma `STREAM_ALARM` + `2x Subir Volumen`, conmutación en modo avión (`mlkit-dual-bundled-v2`: ML Kit OCR + ONNX YOLOv8) y actualización OTA.

<a id="s17-4"></a>
### 17.4 CI/CD y quality gates

El flujo de construcción y publicación de versiones (`frontend/scripts/build-apk.mjs`) ejecuta las siguientes puertas de calidad secuenciales:

```mermaid
flowchart LR
    classDef gate fill:#dcfce7,stroke:#16a34a,color:#0f172a;
    classDef build fill:#e0f2fe,stroke:#0284c7,color:#0f172a;
    classDef pub fill:#ede9fe,stroke:#7c3aed,color:#0f172a;

    A["1. Pruebas Backend (37/37 passed) + Frontend (76/76 passed, 9/9 suites)"]:::gate --> B["2. Verificación TypeScript (tsc -b)"]:::gate
    B -->|"0 errores"| C["3. Bundle Producción (vite build)"]:::build
    C --> D["4. Sincronización Nativa (cap sync android)"]:::build
    D --> E["5. Compilación Kotlin + ONNX/ML Kit (gradlew assembleDebug, Java 21)"]:::build
    E --> F["6. Publicación OTA (AsistenteVisual.apk v1.0.75 + version.json)"]:::pub
```
*Leyenda: Pipeline automatizado de validación, compilación nativa Android y publicación OTA.*

<a id="s17-5"></a>
### 17.5 Calidad de código

- Compilación estricta con TypeScript (`tsc`) sin errores de tipos en ambos paquetes.
- Linter estático `oxlint` configurado en `frontend/package.json` (`npm run lint`).

[↑ Volver al índice](#toc)

---

<a id="s18"></a>
## 18. Instalación, configuración y despliegue

Esta sección proporciona las instrucciones detalladas para configurar las variables de entorno, levantar el sistema localmente y compilar el instalador APK de Android.

<a id="s18-1"></a>
### 18.1 Requisitos del entorno

| Componente | Versión mínima requerida | Propósito |
| :--- | :--- | :--- |
| **Node.js** | `v20.10.0+` (o `v22 LTS`) | Ejecución de backend Fastify, Vite y scripts de empaquetado. |
| **PostgreSQL** | `v15.0+` | Base de datos relacional principal (`tesis_asistente`). |
| **Java JDK** | `OpenJDK 21` (`JavaVersion.VERSION_21`, `jvmTarget = '21'`) | Compilación de proyecto Android Gradle (`compileSdk 36`, `targetSdk 36`, `minSdk 24`). |
| **Android SDK** | `minSdk 24` · `compileSdk 36` · `targetSdk 36` (`variables.gradle`) | Empaquetado de APK (`noCompress 'tflite', 'onnx'`) y librerías nativas Android / ONNX Runtime / ML Kit. |

<a id="s18-2"></a>
### 18.2 Variables de entorno

Crea el archivo `backend/.env` basándote en la siguiente especificación verificada contra [`backend/src/config/env.ts`](backend/src/config/env.ts):

| Variable | Obligatoria | Ejemplo / Valor por defecto | Descripción | Sensible |
| :--- | :---: | :--- | :--- | :---: |
| `NODE_ENV` | Sí | `development` | Entorno de ejecución (`development` \| `test` \| `production`). | No |
| `PORT` | Sí | `3000` | Puerto TCP donde escucha el servidor Fastify. | No |
| `HOST` | Sí | `0.0.0.0` | Interfaz de red (`0.0.0.0` permite conexión desde el teléfono por Wi-Fi). | No |
| `DATABASE_URL` | Sí | `postgresql://postgres:<PASSWORD>@localhost:5432/tesis_asistente?schema=public` | Cadena de conexión a PostgreSQL. | **Sí** |
| `JWT_SECRET` | Sí | `<TU_SECRETO_JWT_MIN_32_CARACTERES>` | Clave secreta para firmar y verificar tokens JWT. | **Sí** |
| `JWT_EXPIRES_IN` | No | `7d` | Tiempo de expiración del token de sesión. | No |
| `CORS_ORIGIN` | No | `*` | Orígenes permitidos por la política CORS. | No |
| `SMTP_HOST` | No | `smtp.ethereal.email` | Servidor SMTP para envío de correos de emergencia SOS. | No |
| `SMTP_PORT` | No | `587` | Puerto del servidor SMTP. | No |
| `SMTP_USER` | No | `<TU_USUARIO_SMTP>` | Usuario de autenticación SMTP (si está vacío, opera en modo simulado seguro). | **Sí** |
| `SMTP_PASS` | No | `<TU_PASSWORD_SMTP>` | Contraseña de aplicación SMTP. | **Sí** |
| `SMTP_FROM` | No | `alerta-sos@asistente-vision.local` (o cuenta SMTP configurada en producción) | Dirección remitente de las alertas SOS. | No |
| `GEMINI_API_KEY` | Sí (Modo Cloud) | `<TU_GEMINI_API_KEY>` | Clave de API de Google AI Studio enviada por cabecera `x-goog-api-key`. | **Sí** |
| `GEMINI_MODEL` | No | `gemini-3.1-flash-lite` | Modelo multimodal primario para OCR, descripción de objetos y guía peatonal. | No |
| `GEMINI_FALLBACK_MODELS` | No | `gemini-3.5-flash-lite,gemma-4-26b-a4b-it,gemma-4-31b-it` | Cadena ordenada de 3 modelos de respaldo de alta cuota en la nube. | No |
| `LOCAL_VISION_MODEL_DIR` | No | `src/modules/vision/models` | Carpeta local donde reside `model-manifest.json` (`mlkit-dual-bundled-v2` está embebido en el APK y configurado en `version.json`/`api.ts`). | No |
| `LOG_DIR` | No | `logs` | Directorio de archivos diarios de log del backend (`backend-AAAA-MM-DD.log`, retención `14` días; leído en [`backend/src/config/logs.ts`](backend/src/config/logs.ts)). | No |
| `ADMIN_DEFAULT_PASSWORD` | No | `""` (fallback dev en seed) | Contraseña inicial para `admin123@gmail.com` usada por `npm run prisma:seed` ([`backend/prisma/seed.ts`](backend/prisma/seed.ts)). Si queda vacía, usa la clave por defecto de desarrollo definida en `seed.ts`. Cambiar en producción. | **Sí** |

<a id="s18-3"></a>
### 18.3 Puesta en marcha local y acceso global

#### Paso previo — Crear la base de datos PostgreSQL
En una instalación limpia, crea la base de datos antes de migrar:
```sql
CREATE DATABASE tesis_asistente;
```
O desde terminal (`psql` en `PATH` o ruta completa de PostgreSQL en Windows):
```bash
psql -U postgres -h localhost -c "CREATE DATABASE tesis_asistente;"
```

#### Terminal 1 — Servidor Backend API (Fastify + PostgreSQL)
```bash
cd backend
npm install
# Copia backend/.env.example a backend/.env y completa DATABASE_URL, JWT_SECRET, SMTP_* y GEMINI_API_KEY
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```
*Nota: las migraciones iniciales (`20261115001256_init`, `20261117040710_panel_admin`) ya están versionadas en `backend/prisma/migrations/`. Usa `npx prisma migrate deploy` en clones nuevos y `npx prisma migrate dev` únicamente cuando modifiques `schema.prisma` y necesites generar una nueva migración.*

#### Terminal 2 — Túnel Global HTTPS (Cloudflare Tunnel)
Permite que teléfonos en cualquier red externa (datos móviles 4G/5G o Wi-Fi ajeno) se conecten al backend y consuman la cascada cloud y actualizaciones OTA sin bloqueos (`--protocol http2 --edge-ip-version 4` para evitar problemas con QUIC en Windows):
- **Requisito (`backend/cloudflared.exe`):** el binario de Cloudflare (~55 MB) está excluido en `.gitignore`. En un equipo nuevo, descarga `cloudflared-windows-amd64.exe` desde los *releases* oficiales de Cloudflare y colócalo como `backend/cloudflared.exe` (o en la raíz del proyecto). Si el archivo no existe, `scripts/start-tunnel.mjs` omite Cloudflare y levanta automáticamente el respaldo SSH vía `localhost.run` (requiere `ssh` en `PATH`).
```bash
cd backend
npm run tunnel
```
*Genera una URL global segura (ej. `https://xxxx.trycloudflare.com`) y la guarda automáticamente en `backend/public/updates/active-tunnel-url.txt`. Si la URL cambia respecto a la compilada en el APK, actualiza `FALLBACK_GLOBAL_URL` en `frontend/src/config/api.ts` (o vuelve a ejecutar `npm run build:apk`, que la inyecta desde `active-tunnel-url.txt`).*

#### Terminal 3 — Frontend en Navegador Web
```bash
cd frontend
npm install
npm run dev
```
*Abre la aplicación en `http://localhost:5173` para pruebas de navegación y componentes.*

<a id="s18-4"></a>
### 18.4 Contenedores

**No aplica:** El proyecto se ejecuta directamente sobre el host local y el dispositivo físico Android mediante red de área local (WLAN/Hotspot) para permitir la depuración directa de sensores hardware, cámara y descarga OTA del APK.

<a id="s18-5"></a>
### 18.5 Despliegue a producción y compilación APK

> [!NOTE]
> **Pesos de modelos versionados en Git (~145 MB):** al clonar el repositorio se descargan `~144.82 MB` de activos IA offline en `frontend/android/app/src/main/assets/models/`:
> - `yolov8l_seg.onnx` (`87.87 MB`)
> - `yolov8m_oiv7.onnx` (`50.12 MB`)
> - `efficientnet_lite2.tflite` (`6.83 MB`)
>
> **Preparación del SDK Android en un equipo nuevo (archivos ignorados por Git):**
> 1. **`android-tools/` (en la raíz del repo):** carpeta portable excluida en `.gitignore` que contiene el JDK 21 (`android-tools/jdk-21.0.6+7`) y el Android SDK (`platform-tools`, `platforms;android-36`, `build-tools`).
> 2. **`frontend/android/local.properties`:** excluido en `.gitignore`; debe crearse con la ruta absoluta a tu Android SDK (en Windows escapar barras invertidas):
>    ```properties
>    sdk.dir=C:\\ruta\\a\\tesis_asistente\\android-tools
>    ```
> 3. **Rutas fijas en `frontend/scripts/build-apk.mjs`:** el script define `JAVA_HOME` como `<raiz>/android-tools/jdk-21.0.6+7` y `ANDROID_HOME` como `<raiz>/android-tools` (además usa `;` como separador de `PATH`, propio de Windows). Si instalaste JDK 21 o Android SDK en otra ubicación (o en macOS/Linux), ajusta `javaHome`, `androidHome` y el separador `path.delimiter` en `frontend/scripts/build-apk.mjs` antes de compilar.
> 4. **URL de túnel (`FALLBACK_GLOBAL_URL`):** `build-apk.mjs` lee `backend/public/updates/active-tunnel-url.txt` y sobreescribe `FALLBACK_GLOBAL_URL` y `FALLBACK_LAN_URL` en `frontend/src/config/api.ts` antes de compilar Vite; para despliegues con dominio fijo, actualiza `FALLBACK_GLOBAL_URL` manualmente o define `VITE_API_URL`.

Para compilar e incrementar automáticamente la versión del APK (`v1.0.30+`):

```bash
cd frontend
npm run build:apk
```

Este comando:
1. Actualiza `FALLBACK_GLOBAL_URL` y `FALLBACK_LAN_URL` en `frontend/src/config/api.ts` (desde `active-tunnel-url.txt` e IP LAN detectada).
2. Incrementa el parche semántico en `frontend/package.json` y `src/version.ts`.
3. Sincroniza `frontend/android/app/build.gradle` (`versionCode 10075` y `versionName "1.0.75"`).
4. Compila el bundle web con Vite (`npm run build`) y sincroniza Capacitor (`npx cap sync android`).
5. Ejecuta Gradle con **OpenJDK 21** local (`gradlew.bat assembleDebug`, `compileSdk 36` / `targetSdk 36`) usando `android-tools/`.
6. Enlaza la URL activa del túnel Cloudflare HTTPS en `backend/public/updates/version.json`.
7. Deposita el archivo `AsistenteVisual.apk` en la carpeta pública del backend para descarga OTA inmediata.

<a id="s18-6"></a>
### 18.6 Verificación post-despliegue y rollback

```bash
# Verificar estado del servidor y disponibilidad de modelos de visión
curl -i http://localhost:3000/health
curl -i http://localhost:3000/api/vision/status
curl -i http://localhost:3000/api/app/latest-version
```

En caso de requerir **rollback** a una versión previa del APK, basta con copiar el binario anterior `AsistenteVisual_v1.0.XX.apk` sobre `AsistenteVisual.apk` en `backend/public/updates/` y actualizar el campo `"version"` en `version.json`.

[↑ Volver al índice](#toc)

---

<a id="s19"></a>
## 19. Equivalencia de entornos

Esta sección compara el comportamiento del sistema entre los entornos de desarrollo/pruebas y la ejecución en dispositivo móvil físico.

<a id="s19-1"></a>
### 19.1 Matriz desarrollo / staging / producción

| Dimensión | Entorno de Pruebas (`NODE_ENV=test`) | Desarrollo Web (`npm run dev`) | Dispositivo Físico Android (`APK v1.0.75`) |
| :--- | :--- | :--- | :--- |
| **Motor de Visión IA** | Simulado determinista (sin llamadas externas; fuerza respuesta controlada) | Cascada Cloud 4 modelos + Fallback Web en `HardwareControls.ts` | **Híbrido Completo:** Cascada Cloud (`gemini-3.1-flash-lite` .. `gemma-4-31b-it`) + `mlkit-dual-bundled-v2` (`LocalVisionEngine.kt`: ML Kit OCR + `YoloOnnxEngine` + TFLite) On-Device |
| **Síntesis de Voz (TTS)** | Mock / Web Speech API | `window.speechSynthesis` | **Android Nativo `TextToSpeech`** con `UtteranceProgressListener`, cola doble búfer y normalizador anti-deletreo |
| **Botón Físico Subir Volumen** | Eventos sintéticos `CustomEvent('volumeKeyPressed')` | Teclado / Botón en pantalla *Capturar* | **Intercepción física `KEYCODE_VOLUME_UP`** (`MainActivity.kt`) y `2x Subir Volumen` en alarma de caída (`MediaSession` + `VolumeProvider`) |
| **Envío de Correo SOS** | Simulado si `SMTP_USER` está vacío (`simulated: true`) | SMTP / Ethereal | Despacho SMTP real desde cuenta configurada en `backend/.env` (`SMTP_FROM`) con geocodificación Nominatim y enlace Google Maps |

<a id="s19-2"></a>
### 19.2 Modo simulación y datos sintéticos

- **Datos semilla:** `cd backend && npm run prisma:seed` puebla de forma segura todos los catálogos requeridos sin alterar registros de usuarios existentes.
- **Simulación de eventos físicos en navegador/tests:** Es posible disparar en la consola del navegador `window.dispatchEvent(new CustomEvent('volumeKeyPressed', { detail: { key: 'UP' } }))` o `window.dispatchEvent(new CustomEvent('nativeFallDetected', { detail: { accelG: 3.2 } }))` para probar los flujos sin sacudir el dispositivo físico.

[↑ Volver al índice](#toc)

---

<a id="s20"></a>
## 20. Operación, observabilidad y continuidad

Esta sección describe los mecanismos de registro de eventos, métricas operativas, respaldos y procedimientos ante incidentes (runbooks).

<a id="s20-1"></a>
### 20.1 Logging y trazas

- **Logging HTTP y archivos diarios (`backend/src/config/logs.ts`):** Fastify utiliza **Pino** (`logger: { level: 'info' }` en desarrollo/producción y `'silent'` en tests). Además, `config/logs.ts` escribe archivos de log diarios en `LOG_DIR` con **retención de 14 días**, aplica saneamiento automático de PII, contraseñas y tokens vía `backend/src/utils/sanear.ts`, y persiste automáticamente los errores HTTP `5xx` en la tabla `registros_error` (consultables desde `/admin/errores`).
- **Auditoría de dominio persistente (`logs_auditoria`):** Registra de forma estructurada cada evento bajo las categorías `AUTH`, `VISION_CLOUD` (`FALLO_GEMINI_FALLBACK`) y `SOS_ALERTA` (`DESPACHO_SOS`, `CANCELACION_SOS`), almacenando el diagnóstico técnico en la columna JSON `detalle_contexto`.

<a id="s20-2"></a>
### 20.2 Métricas, SLI/SLO y alertas

| SLI (Indicador) | SLO (Objetivo de nivel de servicio) | Mecanismo de medición |
| :--- | :--- | :--- |
| **Disponibilidad del Escáner Visual (Cloud + Local)** | $99.9\%$ de capturas resueltas con lectura de voz | Tasa de respuestas exitosas combinando `GeminiService` y `analyzeImageOffline`. |
| **Tiempo de verificación de conectividad** | $\le 2.5\text{ s}$ al entrar al escáner | Timeout configurado en `verifyConnectivityWithoutFrame` y `checkCloudReachable`. |
| **Precisión de ventana de cancelación SOS** | $10000\text{ ms}$ exactos en servidor | Validación en `SosService.cancel` auditada en `logs_auditoria`. |

<a id="s20-3"></a>
### 20.3 Rendimiento y escalabilidad

- **Optimización de ancho de banda móvil:** Antes de transmitir cualquier imagen al backend, `captureVideoFrameBase64` en `VisualScannerScreen.tsx` escala proporcionalmente el fotograma a un máximo de $960\text{ px}$ y lo comprime en JPEG al $85\%$ (`0.85`, timeout `28000 ms`), mientras `ObjectDetectionScreen.tsx` captura **1 frame** de `384 px` en JPEG `0.52` cada `3.5 s` (`CAPTURE_INTERVAL_MS = 3500`, timeout `30000 ms`).
- **Concurrencia y anti-rebote:** El cerrojo `isProcessingRef.current` y `isAnnouncingToastRef.current` junto con la deduplicación de `350 ms` en `subscribeToVolumeKeys` impiden ejecuciones paralelas accidentales cuando el usuario presiona repetidamente el botón de volumen.

<a id="s20-4"></a>
### 20.4 Respaldo y recuperación ante desastres

- **Base de datos PostgreSQL:** Se recomienda respaldo diario mediante `pg_dump -Fc tesis_asistente > backup.dump`.
- **Continuidad en el dispositivo móvil:** Gracias al diseño híbrido y al almacenamiento en `localStorage` + motor local embebido `mlkit-dual-bundled-v2` (ONNX YOLOv8 + Google ML Kit), el teléfono conserva la sesión del usuario y la capacidad de lectura de textos y descripción de objetos en el Escáner Visual incluso ante una caída total del servidor backend.

<a id="s20-5"></a>
### 20.5 Runbooks

1. **Incidente: Saturación o bloqueo de cuota en el modelo principal (`429 Too Many Requests`):**
   - *Acción automática:* `GeminiService` rota automáticamente por los 3 modelos de respaldo en `GEMINI_FALLBACK_MODELS` (`gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`), aplicando cooldown en RAM solo ante `HTTP 429` (`1` reintento `350 ms` en `503`) y backoff `QUOTA_BACKOFF_MS = 6500 ms` en `ObjectDetectionScreen.tsx`.
   - *Acción del operador:* Si se desea cambiar el modelo primario sin recompilar el código, editar `GEMINI_MODEL` en `backend/.env` y reiniciar el proceso backend.
2. **Incidente: El teléfono no descarga la actualización OTA:**
   - *Verificación:* Comprobar que el teléfono y la laptop estén en la misma subred (`192.168.100.17`) o con túnel activo (`npm run tunnel` con `--protocol http2 --edge-ip-version 4`) y que el permiso *"Instalar aplicaciones desconocidas"* esté concedido para **Asistente Visual**.

[↑ Volver al índice](#toc)

---

<a id="s21"></a>
## 21. Manual de usuario y protocolos operativos

Esta sección sirve como guía operativa directa para los usuarios del sistema y documenta el catálogo de mensajes hablados de la aplicación.

<a id="s21-1"></a>
### 21.1 Acceso y roles

- **Ingreso por primera vez:** Abrir la aplicación **Asistente Visual**. En la pantalla de inicio de sesión, pulsar **Crear cuenta nueva** (o **Continuar con Google**).
- **Registro en 2 pasos:**
  - **Paso 1 (Datos personales):** Cada campo cuenta con un botón de micrófono a la derecha para dictar el valor por voz. Al dictar o escribir la fecha de nacimiento, la edad se calcula sola.
  - **Paso 2 (Contacto de emergencia):** Completar nombre, parentesco, teléfono y correo electrónico del familiar. Si necesitas regresar al Paso 1 con la flecha superior izquierda `<`, todos tus datos se conservarán intactos.

<a id="s21-2"></a>
### 21.2 Procedimientos por rol

#### Procedimiento 1: Uso del Escáner Visual (Leer texto y Describir objeto)
1. Desde la pantalla de **Inicio**, entrar en **Escáner visual**.
2. La cámara trasera se activará en vivo y escucharás automáticamente: *"Presiona el botón de subir volumen para leer el texto frente a ti."* (o *"para describir el objeto frente a ti"* al cambiar de pestaña, controlado por `useLecturaAutomatica`).
3. Por defecto estarás ubicado en la pestaña **Leer texto**. Si deseas cambiar a **Describir objeto**, toca la pestaña derecha (TalkBack te indicará el nombre del botón sin que la app superponga otra voz).
4. Apunta la cámara trasera hacia el documento, cartel, botella o producto y presiona una vez el **botón físico de Subir Volumen** de tu teléfono.
5. Si no tienes internet en el teléfono, el escáner habrá activado el modo local en silencio al entrar; al presionar **Subir Volumen** sin red escucharás la notificación completa (*"Sin conexión a internet. Se entrará en ejecución modelo de IA local..."*, con pausa de `1.2 s`) y el modelo embebido del teléfono procesará y leerá el resultado.
6. Puedes usar los botones inferiores **Leer**, **Pausar** y **Repetir** cuantas veces necesites.

#### Procedimiento 2: Activación y Cancelación de Alerta SOS
1. Ante una caída detectada por los **2 patrones biomecánicos** calibrados al 95% Apple Watch (o al pulsar la tarjeta **SOS** en `HomeScreen.tsx`), sonará la alarma nativa (`STREAM_ALARM` al 90% + pitido + `"¡Ayuda, me caí! Presiona dos veces subir volumen."`) y se abrirá `SendingAlertScreen` (`w-72 h-72`): primero habla el aviso con micrófono apagado, luego emite pitido `880 Hz` + vibración `140 ms` y recién enciende micrófono en escucha continua (`escucharContinuo` + `esComandoCancelar`) e inicia los **10 segundos** reales.
2. Si fue un tropiezo sin gravedad, presiona **2x Subir Volumen** (dentro o fuera de la app), toca el botón **Cancelar** o di *"Cancelar"* antes de que terminen los 10 segundos.
3. Si no se cancela, la aplicación despachará automáticamente un correo electrónico de emergencia (SMTP desde la cuenta configurada en `backend/.env`) con tu ubicación GPS y dirección geocodificada vía Nominatim a tus contactos registrados.

<a id="s21-3"></a>
### 21.3 Mensajes del sistema y acciones recomendadas

| Mensaje hablado por el sistema (Toast / Voz) | Significado | Acción recomendada para el usuario |
| :--- | :--- | :--- |
| *"Presiona el botón de subir volumen para leer el texto frente a ti."* | La cámara en tiempo real del Escáner Visual está lista en modo *Leer texto*. | Apuntar al texto y presionar el botón físico de Subir Volumen. |
| *"Sin conexión a internet. Se entrará en ejecución modelo de IA local. Presiona el botón de subir volumen para tomar la foto."* | El teléfono no tiene salida a internet al capturar y ejecuta el motor local embebido (`LocalVisionEngine.kt`: ML Kit OCR + `YoloOnnxEngine`). | Esperar a que termine de hablar el aviso (`1.2 s`) y presionar Subir Volumen para capturar. |
| *"Mantén precaución, actualizando vista."* | En Guía Peatonal (`/deteccion`), ocurrió un corte momentáneo de red o cuota cloud. | Mantener precaución al caminar mientras la app reintenta automáticamente el siguiente ciclo (`3.5 s`). |
| *"¡Ayuda, me caí! Presiona dos veces subir volumen."* | El servicio inercial 24/7 confirmó una caída y activó la alarma nativa (`STREAM_ALARM`). | Si estás bien, presiona dos veces seguidas **Subir Volumen** o cancela en pantalla dentro de `10 s`. |
| *"No se detectó ningún texto frente a la cámara."* | El fotograma capturado no contiene palabras legibles. | Acercar o centrar el documento/envase a unos 20–30 cm de la cámara y volver a presionar Subir Volumen. |
| *"Actualización obligatoria disponible..."* | Se publicó una nueva versión del APK en el servidor. | Presionar el botón **Actualizar e Instalar Ahora** y confirmar la instalación en Android. |

[↑ Volver al índice](#toc)

---

<a id="s22"></a>
## 22. Viabilidad y gestión de riesgos

Esta sección analiza la factibilidad técnica, operativa y económica del proyecto, junto con la matriz de gestión de riesgos.

<a id="s22-1"></a>
### 22.1 Técnica

El sistema es **100% viable técnicamente**: todas las integraciones críticas (puente nativo Kotlin en Android `minSdk 24` / `compileSdk 36` / `targetSdk 36`, intercepción de botones físicos incluyendo `2x Subir Volumen` vía `MediaSession`, síntesis de voz con `UtteranceProgressListener` y cola doble búfer, motor dual embebido `mlkit-dual-bundled-v2` con `YoloOnnxEngine` + ML Kit, cascada de 4 modelos cloud de alta cuota en Fastify y persistencia 3FN de 24 tablas en PostgreSQL) se encuentran implementadas, compiladas y verificadas en código y hardware físico.

<a id="s22-2"></a>
### 22.2 Operativa

Diseñado bajo criterios de ergonomía no visual: la sustitución de disparos táctiles por el botón físico de volumen, la coexistencia con TalkBack, la secuencia sin eco en SOS y la persistencia de formularios eliminan las principales causas de abandono en usuarios con discapacidad visual.

<a id="s22-3"></a>
### 22.3 Económica (TCO)

| Rubro | Proveedor / Recurso | Costo mensual estimado (MVP / Académico) | Observación |
| :--- | :--- | :---: | :--- |
| **Inferencia IA en la Nube** | Google AI Studio (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` → `gemma-4-31b-it`) | $\$0.00\text{ USD}$ | Cubierto por las cuotas gratuitas combinadas de los 4 modelos cloud de alta cuota. |
| **Inferencia IA Local** | `mlkit-dual-bundled-v2` embebido en APK (`yolov8l_seg.onnx` + `yolov8m_oiv7.onnx` + ML Kit OCR + `efficientnet_lite2.tflite`) | $\$0.00\text{ USD}$ | Se ejecuta en el procesador/RAM del teléfono del usuario sin costo por petición ni descargas externas. |
| **Notificaciones SOS** | Correo Electrónico SMTP (`CORREO` vía Nodemailer + Nominatim OSM) | $\$0.00\text{ USD}$ | Canal gratuito implementado en producción (WhatsApp y SMS permanecen como `Futura actualización` / `NO_IMPLEMENTADO_PROD`). |
| **Base de Datos y Backend** | PostgreSQL + Node.js Fastify | $\$0.00\text{ USD}$ (Host local) | Desplegable en VPS económico ($\approx \$5 - \$10\text{ USD/mes}$) para salida a internet pública. |

<a id="s22-4"></a>
### 22.4 Matriz de riesgos

| ID | Riesgo identificado | Probabilidad | Impacto | Exposición | Estrategia de mitigación implementada | Responsable | Estado |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- | :--- |
| **RK-01** | Pérdida total de internet móvil durante el uso del Escáner Visual | Alta | Alto | Alta | Detección proactiva (`checkInternetStatus`) y conmutación automática al motor embebido `LocalVisionEngine.kt` (`YoloOnnxEngine` + Google ML Kit). | Arquitecto / Dev | 🟢 Mitigado |
| **RK-02** | Agotamiento de cuota RPM/RPD/TPM o picos 503 en el modelo principal cloud | Media | Medio | Media | Cascada de 4 modelos de alta cuota en `GEMINI_FALLBACK_MODELS`, cooldown exclusivo en `HTTP 429` (`35 s`/`15 min`), reintento `350 ms` en `503` y ritmo `3.5 s` en Detección de Objetos. | Backend Dev | 🟢 Mitigado |
| **RK-03** | Interrupción del mensaje hablado del Toast por doble disparo del botón de volumen | Media | Alto | Media | Deduplicación de $350\text{ ms}$ en `subscribeToVolumeKeys`, cerrojo `isAnnouncingToastRef` y espera de `UtteranceProgressListener.onDone` + pausa de $1.2\text{ s}$. | Mobile Dev | 🟢 Mitigado |
| **RK-04** | Lectura robótica o deletreo letra por letra de etiquetas en mayúsculas | Alta | Medio | Alta | Normalizador fonético `normalizeTextForFluentSpeech` en `HardwareControlsPlugin.kt` que convierte mayúsculas a minúsculas naturales y expande abreviaturas. | Mobile Dev | 🟢 Mitigado |
| **RK-05** | Rechazo de `git push` en GitHub por archivos binarios mayores a 100 MB | Baja | Medio | Baja | Exclusión de `android-tools/` y `*.apk` en `.gitignore` y limpieza de historial de commits. | DevOps | 🟢 Mitigado |

[↑ Volver al índice](#toc)

---

<a id="s23"></a>
## 23. Gestión del proyecto, metodología y cronograma

Esta sección documenta la metodología de ingeniería aplicada, el flujo de trabajo en Git, la definición de terminado (*Definition of Done*), el cronograma de hitos y la hoja de ruta futura.

<a id="s23-1"></a>
### 23.1 Metodología

El desarrollo sigue una metodología **Iterativa e Incremental guiada por Especificaciones y Pruebas (Spec-Driven & Test-Verified Engineering)** con ciclos cortos de entrega continua de versiones OTA (`v1.0.1` → `v1.0.75`) validadas directamente sobre el dispositivo físico objetivo.

<a id="s23-2"></a>
### 23.2 Gobernanza y roles

- **Investigador y Desarrollador Principal:** Responsable del levantamiento de requerimientos de accesibilidad, arquitectura full-stack/móvil, pruebas en dispositivo físico y documentación de tesis (Equipo de Tesis — UNEMI).

<a id="s23-3"></a>
### 23.3 Ramas y revisión de código

```mermaid
gitGraph
    commit id: "ed4c9f5: Base Monorepo 3FN + Fastify + React"
    commit id: "v1.0.17: Modal OTA Obligatorio + Silenciado Voz"
    commit id: "v1.0.21: Registro 2 Pasos + Persistencia Bidireccional"
    commit id: "v1.0.25: Escáner Visual Vivo + Cascada Gemini .env"
    commit id: "b24c377: Limpieza Git y Sincronización GitHub"
    commit id: "v1.0.27: Modelos IA Locales"
    commit id: "v1.0.28: Red Proactiva + Voz Fluida + Visión HSV"
    commit id: "v1.0.40: IA Local SmolVLM2 GGUF + Fix fdsan SIGABRT"
    commit id: "v1.0.45: Guía Peatonal /navigate + Fallback Túnel"
    commit id: "v1.0.49: Cadena Cuotas Gemini + Circuit Breaker + Prefetch"
    commit id: "v1.0.50: Auth Real + Validadores + Panel Admin Mock + Migración"
    commit id: "v1.0.51: Caídas 3 Patrones 24/7 + Alarma STREAM_ALARM + SMTP Nominatim"
    commit id: "v1.0.52: Cascada 4 Modelos Gemma 4 + 2 Frames 6s + Doble Búfer TTS"
    commit id: "v1.0.60: Motor Dual ONNX YOLOv8 + ML Kit Embebido + Panel Admin PostgreSQL"
    commit id: "v1.0.66: Bucle /navigate 1 Frame 3.5s + Cooldown solo 429 + Lectura Auto"
    commit id: "v1.0.67: Tutorial Inicio + Voz Continua Cancelar + Voice Access sr-only"
    commit id: "v1.0.75: Caídas 95% Apple Watch (2 Patrones) + Endpoints Túnel/LAN"
```
*Leyenda: Historial de evolución de versiones sincronizado en las ramas principales del proyecto.*

<a id="s23-4"></a>
### 23.4 Definition of Done (DoD)

Un incremento funcional se considera **Terminado (Done)** únicamente cuando cumple:
1. Código compilando sin errores en TypeScript (`tsc -b`) y Kotlin (`gradlew assembleDebug`, Java 21).
2. Pruebas de Backend pasando al $100\%$ (`37/37 passed` en `5` archivos) y pruebas de Frontend pasando al $100\%$ vía `run-vitest.mjs` (`9/9` suites, `76/76 passed`, `0 failed`).
3. Sin exposición de secretos ni archivos $> 100\text{ MB}$ en el árbol de Git.
4. APK generado (`versionCode 10075`, `versionName "1.0.75"`) y publicado en `backend/public/updates/version.json` para verificación en el teléfono físico.

<a id="s23-5"></a>
### 23.5 Cronograma (Gantt)

```mermaid
gantt
    title Cronograma de Ejecución de Incrementos del Proyecto (2026)
    dateFormat YYYY-MM-DD
    section Fase 1 Base y BD 3FN
    Modelado PostgreSQL 21 tablas y Migración :done, f1, 2026-10-01, 10d
    API Fastify Auth Contacts SOS y Tests     :done, f2, after f1, 10d
    section Fase 2 Accesibilidad y Móvil
    Puente Nativo Kotlin TTS FallService OAuth :done, f3, after f2, 8d
    Registro 2 Pasos Persistencia y Validadores:done, f4, after f3, 5d
    section Fase 3 Visión IA Híbrida y SOS 24/7
    Escáner Vivo y SmolVLM2 GGUF llama.cpp    :done, f5, 2026-11-03, 9d
    Caídas 24/7 Nominatim y Cascada 4 Modelos :done, f6, 2026-11-12, 7d
    section Fase 4 Motor Dual Embebido y Admin Real
    Panel Admin 24 tablas y ONNX YOLOv8 + MLKit:done, f7, 2026-11-18, 2d
    section Fase 5 Accesibilidad y Rigor Apple Watch
    Lectura Auto Tutorial Voz Continua y 95%   :done, f8, 2026-11-22, 8d
```
*Leyenda: Cronograma de hitos de ingeniería completados hasta la versión `1.0.75` (`2026-11-29`).*

<a id="s23-6"></a>
### 23.6 Roadmap y deuda técnica

- **Completado (`v1.0.75`):** Panel Administrativo Full-Stack (`/api/admin/*`, **24 tablas**, guardia `soloAdmin` con `ADMIN` + `admin123@gmail.com`), `ComentarioForm.tsx` simplificado (`{ texto }` a `/api/comentarios`), telemetría fail-safe (`/api/actividad/*`), logs saneados con retención 14d y persistencia de 5xx (`/api/logs`), historial por usuario con resumen hablado (`getTextoHistorial`), lectura automática de pantallas (`useLecturaAutomatica.ts` + `textosPantalla.ts`), pausa de escucha al hablar (`VoiceEngine.ts`), palabra de activación fija `"Asistente"`, botón **Tutorial** en `HomeScreen.tsx`, etiquetas `sr-only` para Google Voice Access en `ContactsCrudScreen.tsx`, escucha continua de *"Cancelar"* (`escucharContinuo` en `services/voz.ts` y `SendingAlertScreen.tsx`), guía peatonal optimizada (`1` frame cada `3.5 s`, sin metros numéricos, timeouts `12s`/`18s`/`6s`, cooldown exclusivo `429`), detección de caídas calibrada al **95% Apple Watch** (2 patrones sin Patrón C + aborto voluntario), motor local embebido `mlkit-dual-bundled-v2`, compilación **Java 21**, y **113/113 pruebas pasando** (`37/37` Backend + `76/76` Frontend).
- **Deuda técnica conocida y trabajo futuro:**
  - Integración comercial con proveedores de **WhatsApp Business Cloud API** y **SMS Gateway** (actualmente marcados como `Futura actualización` / `NO_IMPLEMENTADO_PROD`).

[↑ Volver al índice](#toc)

---

<a id="s24"></a>
## 24. Troubleshooting y FAQ

Esta sección reúne las soluciones verificadas a los problemas técnicos más comunes durante el desarrollo, despliegue y uso móvil.

<a id="s24-1"></a>
### 24.1 Problemas comunes

| Síntoma / Error observado | Causa probable | Solución verificada |
| :--- | :--- | :--- |
| **`HTTP 401 ACCESS_TOKEN_TYPE_UNSUPPORTED` al llamar a Gemini API** | Las claves de Google AI Studio con formato `AQ.Ab8...` requieren enviarse por cabecera `x-goog-api-key` y cuidando caracteres ambiguos (`I` mayúscula vs `l` minúscula). | Verificar la clave exacta en `backend/.env` (`GEMINI_API_KEY`) y mantener el envío mediante el header `'x-goog-api-key'` implementado en `gemini.service.ts`. |
| **`Can't push refs to remote` / Archivo supera 100 MB en GitHub** | Inclusión accidental de `android-tools/*.zip` o binarios `.apk` en un commit previo. | Asegurar que `/android-tools/` y `*.apk` estén en `.gitignore`. Si ya fueron commiteados, limpiar el historial con `git filter-branch --index-filter`. |
| **El Toast de "Se entrará en ejecución modelo de IA local" se cortaba antes de terminar de hablar** | El botón físico de volumen disparaba dos eventos seguidos y `speak()` resolvía antes de que Android TTS terminara la locución. | Resuelto en `v1.0.28` mediante deduplicación de `350 ms` en `subscribeToVolumeKeys`, `UtteranceProgressListener` en `HardwareControlsPlugin.kt` y verificación proactiva de red. |
| **La voz del teléfono deletrea palabras letra por letra al leer un envase** | El texto impreso en el envase está en MAYÚSCULAS y Android TTS lo interpreta como siglas. | Resuelto en `v1.0.28` mediante el normalizador fonético `normalizeTextForFluentSpeech` en `HardwareControlsPlugin.kt`. |
| **El teléfono no conecta con `http://192.168.100.17:3000`** | La dirección IP local de la computadora en la red Wi-Fi / Hotspot cambió o el Firewall de Windows bloquea el puerto `3000`. | Verificar la IP actual con `ipconfig`, actualizar `FALLBACK_LAN_URL` en `frontend/src/config/api.ts`, confirmar `HOST=0.0.0.0` y permitir TCP `3000` en el Firewall. |

<a id="s24-2"></a>
### 24.2 Preguntas frecuentes (FAQ)

- **¿Por qué no se empaqueta un modelo gigante como Gemma 4 de 26B o 31B parámetros dentro del APK del teléfono?**
  Porque un modelo de 26 o 31 mil millones de parámetros pesa entre 16 GB y 22 GB en disco, exige más de 24 GB de memoria de video dedicada (VRAM) y en un procesador móvil tarda varios minutos o provoca el cierre inmediato de la aplicación por falta de memoria (`OutOfMemoryError`). En su lugar, la aplicación embebe directamente el motor dual **`mlkit-dual-bundled-v2`** (`LocalVisionEngine.kt`): **Google ML Kit Text Recognition (`16.0.1`)** para OCR y **`YoloOnnxEngine.kt`** (`onnxruntime-android:1.20.0`) con **`yolov8l_seg.onnx`** (`87.87 MB`, 80 clases COCO + máscaras `160x160`) y **`yolov8m_oiv7.onnx`** (`50.12 MB`, 601 clases Open Images V7), respaldado por ML Kit (`object-detection`, `image-labeling` y `efficientnet_lite2.tflite` de `6.83 MB`).
- **¿Cuando instalo o actualizo el APK, el motor de IA local requiere descargas adicionales?**
  **No.** A partir de `v1.0.60`, los modelos locales (`yolov8l_seg.onnx`, `yolov8m_oiv7.onnx`, sus archivos `*_labels.txt` y `efficientnet_lite2.tflite`) vienen **embebidos dentro del propio APK** (`bundled: true`, `noCompress 'tflite', 'onnx'`), por lo que el Escáner Visual offline funciona desde el primer arranque sin descargas post-instalación.

<a id="s24-3"></a>
### 24.3 Cómo reportar un problema

Abre un *Issue* en el repositorio oficial del proyecto (`tesis_asistente`) adjuntando:
1. Versión del APK instalada (visible en `version.json`, p. ej. `1.0.75`).
2. Modelo del teléfono y versión de Android.
3. Si el fallo ocurrió con internet activo (Modo Cloud) o sin internet (Modo IA Local).
4. Salida del log de consola o registro correspondiente en la tabla `logs_auditoria`.

[↑ Volver al índice](#toc)

---

<a id="s25"></a>
## 25. Contribución, versionado y changelog

Esta sección define las normas de contribución, la convención de commits, el esquema de versionado semántico y el historial de versiones publicadas.

<a id="s25-1"></a>
### 25.1 Guía de contribución

1. Crea una rama descriptiva a partir de la rama principal (`master`) con `git checkout -b feat/nueva-mejora` o `fix/correccion`.
2. Ejecuta las pruebas de backend (`cd backend && npm test`) y frontend (`cd frontend && npm test -- --run`) verificando que el $100\%$ pase.
3. Si modificaste código del frontend o plugins nativos Android, ejecuta `cd frontend && npm run build:apk` para validar la compilación completa del APK.

<a id="s25-2"></a>
### 25.2 Commits y versionado semántico

El proyecto utiliza **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`) y **Versionado Semántico (`MAJOR.MINOR.PATCH`)** automatizado por `frontend/scripts/build-apk.mjs`.

<a id="s25-3"></a>
### 25.3 Changelog

#### `[1.0.75]` — 2026-11-29
- **Changed:** Calibrado el servicio y detector de caídas (`InertialFallForegroundService.kt` e `InertialFallDetector.ts`) al **95% de rigor estilo Apple Watch** eliminando el Patrón C por giro/sacudida pura (evita falsos positivos al rotar `90°` vertical ↔ horizontal), incorporando filtro de gravedad independiente de frecuencia (`tau = 0.18 s`), reloj monotónico `SystemClock.elapsedRealtime()`, fallback angular suavizado (`rawDtSec >= 0.008f`), asentamiento `500 ms`, inmovilidad estricta `2200 ms` (`linearG < 0.25G`, `gyro < 0.70 rad/s`), aborto por recuperación voluntaria y validación postural (`>=50°` / `>=55°`).
- **Fixed:** Ampliadas y corregidas las pruebas L1 en `InertialFallDetector.test.ts` (**`8/8 passed`**); suite completa Frontend en **`9/9` suites / `76/76 passed`** (`0 failed`) y Backend **`37/37 passed`**.
- **Changed:** Actualizada URL del túnel Cloudflare y `FALLBACK_LAN_URL` a `http://192.168.100.17:3000` en `frontend/src/config/api.ts`, y sincronizado `versionCode 10075` / `versionName "1.0.75"` en `build.gradle`, `version.ts`, `package.json` y `version.json`.

#### `[1.0.67]` — 2026-11-23
- **Added:** Botón accesible **Tutorial** en `HomeScreen.tsx` (`getTextoTutorialInicio` con toggle iniciar/detener; lectura inicial reducida a `PREGUNTA_INICIO`), escucha continua de *"Cancelar"* en `SendingAlertScreen.tsx` (`escucharContinuo` y `esComandoCancelar` en `services/voz.ts`) y atributos `aria-label`, `title` y `<span className="sr-only">` en acciones de contacto (`ContactsCrudScreen.tsx`) para compatibilidad con **Google Voice Access**.
- **Changed:** Simplificado `ComentarioForm.tsx` y `sesionBackend.ts` enviando solo `{ texto }` sin selector de sección; fijada la palabra de activación `"Asistente"` en `VoiceEngine.ts` removiendo la configuración editable en `SettingsScreen.tsx` y `AppContext.tsx` (`asistente_wake_word`).
- **Added:** Pruebas actualizadas en `lecturaPantalla.test.tsx` (`12`), `voz.test.ts` (`8`) y `components.test.tsx` (`4`), y sincronizado `versionCode 10067` / `versionName "1.0.67"`.

#### `[1.0.66]` — 2026-11-22
- **Added:** Sistema unificado de lectura automática por pantalla (`useLecturaAutomatica.ts`, `textosPantalla.ts` y pausa de reconocimiento al hablar en `VoiceEngine.ts`) integrado en `HomeScreen`, `SettingsScreen`, `ContactsCrudScreen`, `HistoryScreen` (`getTextoHistorial`), `VisualScannerScreen`, `ObjectDetectionScreen` y `VoicePracticeScreen`.
- **Changed:** Optimizado el pipeline de visión cloud: `ObjectDetectionScreen.tsx` captura **1 frame** (`384 px`, JPEG `0.52`) cada `3500 ms` con timeout `30000 ms` y sin estimación de metros (`distancia_m` nullable/opcional en `vision.schema.ts`); `VisualScannerScreen.tsx` usa JPEG `0.85` con timeout `28000 ms` y modo local silencioso al entrar.
- **Fixed:** En `gemini.service.ts` los timeouts se diferencian por modelo (`12000 ms` primario / `18000 ms` respaldos Gemini / `6000 ms` Gemma 4) con `1` reintento rápido tras `350 ms` en `503`, `maxOutputTokens: 550` en `/navigate` y *circuit breaker* aplicado únicamente ante `HTTP 429`. Sincronizado `versionCode 10066` / `versionName "1.0.66"`.

#### `[1.0.60]` — 2026-11-19
- **Added:** Motor de visión local dual embebido **`mlkit-dual-bundled-v2`** (`version: "7.0.0"`, `bundled: true`, `noCompress 'tflite', 'onnx'`): `LocalVisionEngine.kt` + `YoloOnnxEngine.kt` (`com.microsoft.onnxruntime:onnxruntime-android:1.20.0`) con **`yolov8l_seg.onnx`** (`87.87 MB`, 80 clases COCO + máscaras `160x160`) y **`yolov8m_oiv7.onnx`** (`50.12 MB`, 601 clases Open Images V7) fusionados por IoU y completitud de objeto junto con `SpanishVisionDictionary.kt`, OCR local con **Google ML Kit Text Recognition (`16.0.1`)** y respaldo ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9`, `image-labeling-custom:17.0.3` con `efficientnet_lite2.tflite` de `6.83 MB`). Expuesto vía `GET /api/vision/local-model-info`.
- **Added:** Panel Administrativo Full-Stack (`/admin/*` y `/api/admin/*`) conectado a PostgreSQL (`adminApi.ts`, guardia `soloAdmin` con rol `ADMIN` en BD + fallback `admin123@gmail.com` en `esAdmin.ts`), segunda migración Prisma `20261117040710_panel_admin` (con `down.sql`) agregando `sesiones_app`, `comentarios` y `registros_error` (**24 tablas** totales), scripts `prueba:panel-admin` / `prueba:panel-admin:limpiar`, `ComentarioForm.tsx` en Ajustes (`POST /api/comentarios`), telemetría fail-safe en `core/backend/sesionBackend.ts` (`/api/actividad/*`), ingesta de errores (`POST /api/logs`), logging diario con retención de 14 días y saneamiento (`config/logs.ts`, `utils/sanear.ts`, persistencia automática de 5xx), historial por usuario (`core/history/*`) y `services/voz.ts` (`@capacitor-community/speech-recognition`).
- **Changed:** Actualizado entorno Android a **Java 21** (`JavaVersion.VERSION_21`, `jvmTarget = '21'`), `FALLBACK_LAN_URL` a `192.168.1.5:3000`, `UpdateNotificationModal.tsx` (bloquea sin botón `X` en APK nativo y se omite en navegador salvo `?previewUpdateModal=1`), y sincronizado `versionCode 10060` / `versionName "1.0.60"`.
- **Fixed:** Resuelto `TD-TEST-01` mediante `frontend/scripts/run-vitest.mjs`; pruebas Backend **`37/37 passed`** en `5` archivos (`admin-panel.test.ts` incluido) y Frontend **`8` suites / `59` casos** (`7` suites pasan con `55 passed`; `InertialFallDetector.test.ts` reporta `4 failed` de `6`).
- **Removed:** Eliminada la arquitectura GGUF/llama.cpp/descarga externa (`SmolVLM2`, `llamacpp-kotlin`, `tasks-genai`, `GemmaLocalVisionEngine.kt`, `ResilientModelDownloaderService.kt`, `download-gemma-model.mjs`, `backend/public/models/`) y el modo mock del panel administrativo (`adminMockData.ts`).

#### `[1.0.52]` — 2026-11-18
- **Changed:** Reestructurada la cascada cloud en `backend/src/config/env.ts` y `gemini.service.ts` a **4 modelos de alta cuota**: `gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` (con `thinkingConfig: { thinkingLevel: 'MINIMAL' }` y `maxOutputTokens >= 380`) → `gemma-4-31b-it`, con timeout por intento de `7500 ms` y reporte de `latencyMs`.
- **Changed:** Optimizado `ObjectDetectionScreen.tsx` a captura de **2 frames** (`384 px`, JPEG `0.52`, separados `600 ms`) cada `6 s` (`CAPTURE_INTERVAL_MS = 6000`, máx `10 RPM`), enviando `imagenes_base64` e `imagen_base64`, timeout `14000 ms`, `QUOTA_BACKOFF_MS = 6500 ms`, y **cola doble búfer TTS** (`runSpeechBatch`, `enqueueSpeechBatch`, `PHRASE_GAP_MS = 250 ms`) con interrupción inmediata ante `riesgo === 'ALTO'` o `DETENERSE` y frase de respaldo (`"Mantén precaución, actualizando vista."`).
- **Added:** Generación de `indicaciones_secuenciales` (2 oraciones breves) con respaldo `buildSequentialGuidance()` y parser JSON tolerante a preámbulos de Gemma 4 en `vision.service.ts` / `vision.schema.ts` (cubierto en `vision-pipeline.test.ts`; suite backend `32/32 passed` en 4 archivos).
- **Changed:** Actualizado `backend/scripts/start-tunnel.mjs` a `--protocol http2 --edge-ip-version 4` (evita QUIC por defecto en Windows), sincronizada IP LAN de referencia a `192.168.1.3` en `frontend/src/config/api.ts`, y sincronizado `frontend/android/app/build.gradle` a `versionCode 10052` / `versionName "1.0.52"` (`build-apk.mjs`).

#### `[1.0.51]` — 2026-11-18
- **Added:** Detección de caídas 24/7 en `InertialFallForegroundService.kt` e `InertialFallDetector.ts` con **3 patrones biomecánicos** (caída libre `<0.55G` + impacto `>=2.25G`; choque directo `>=2.65G` + inclinación `>=25°`; sacudida/giro repetido `>=3` picos `>=2.20G` o `>=4.0 rad/s` en `1.4 s`), fallback angular sin giroscopio hardware y pausa tolerante a pulso en mano (`850 ms`, `linearG < 0.45G`).
- **Added:** Alarma nativa en segundo plano (`STREAM_ALARM` al 90% + pitido `ToneGenerator` + TTS sin solapamiento vía `UtteranceProgressListener` diciendo `"¡Ayuda, me caí! Presiona dos veces subir volumen."`), detención con **2x Subir Volumen** dentro y fuera de la app (`MediaSession` + `VolumeProvider` + `AudioTrack` silencioso), `FullScreenIntent` sobre pantalla bloqueada y despacho HTTP autónomo tras `10 s`.
- **Added:** Despacho SOS real exclusivo por **Correo Electrónico (SMTP Nodemailer)** desde la cuenta SMTP configurada (`mailer.service.ts`) con geocodificación inversa **OpenStreetMap Nominatim**, coordenadas reales, precisión GPS, hora Ecuador y enlace Google Maps; `POST /api/sos/dispatch` admite JWT o respaldo (`correo_usuario` + `contactos_respaldo`), mientras `POST /api/sos/cancel` mantiene `app.authenticate`.
- **Added:** En `SendingAlertScreen.tsx`, secuencia sin eco acústico (habla aviso con micrófono apagado → pitido `880 Hz` + vibración `140 ms` → enciende micrófono + `10 s` reales) con botón rojo central ampliado (`w-72 h-72`); en `HardwareControlsPlugin.requestStartupPermissions`, solicitud de permisos `POST_NOTIFICATIONS`, `CAMERA`, `RECORD_AUDIO`, `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, GPS activo, `SYSTEM_ALERT_WINDOW` y exención de batería.

#### `[1.0.50]` — 2026-11-18
- **Added:** Autenticación real contra PostgreSQL + Argon2id + JWT en `sosApi.ts`, `LoginScreen.tsx`, `RegisterStep1Screen.tsx` y `AppContext.tsx` (sin login ficticio), con rechazo `HTTP 401` (`code: 'GOOGLE_ACCOUNT_NO_PASSWORD'`) cuando cuentas Google (`google_sub`, `password_hash = null`) intentan ingresar manualmente.
- **Added:** Validadores estrictos en `frontend/utils/` (`emailValidator`, `nameValidator`, `phoneValidator`, `birthDateValidator`, `relationshipValidator`, `contactValidator`, `primaryContact`) y `passwordValidator.ts` (`PASSWORD_MAX_LENGTH = 64`, sin solo espacios, detección Bloq Mayús en Login/Registro), más migración inicial Prisma `backend/prisma/migrations/20261115001256_init/migration.sql` (21 tablas).
- **Changed:** Contactos sincronizados con PostgreSQL (`/api/contacts`), etiquetas en `RegisterStep2EmergencyScreen.tsx` (`Correo electrónico`: `Disponible`; `WhatsApp` y `SMS`: `Futura actualización`), remoción del botón flotante píldora `SOS` en `AppLayout.tsx`, e incorporación del módulo **Panel Administrativo frontend (`/admin/*`)** (`ResumenScreen`, `AuditoriaScreen`, `ComentariosScreen`, `ErroresScreen`, `ErrorDetalleScreen`, `CuentaScreen`, `esAdmin.ts`) en modo `mock` por defecto (`adminMockData.ts`).

#### `[1.0.49]` — 2026-11-12
- **Added:** Reorganización óptima de modelos de IA en la nube por cuota Free Tier de Google AI Studio (`gemini-3.1-flash-lite` y `gemini-3.5-flash-lite` con 15 RPM / 500 RPD) e incorporación de **Circuit Breaker en RAM** en `gemini.service.ts` para saltar en $0\text{ ms}$ modelos que agoten su cuota diaria (`HTTP 429`).
- **Added:** Pipeline de inferencia no bloqueante con *prefetch* en Detección de Objetos (`ObjectDetectionScreen.tsx`): compresión de fotograma a $448\text{ px}$ JPEG 0.58 (~14 KB) reduciendo el tránsito por el túnel a ~210 ms, y solapamiento del envío del siguiente frame mientras el TTS pronuncia la instrucción anterior.
- **Fixed:** Auditoría Prisma desvinculada del ciclo crítico (`fire-and-forget`) para garantizar que la latencia de base de datos no afecte la velocidad de la guía peatonal en tiempo real.

#### `[1.0.45]` — 2026-11-12
- **Added:** Implementación integral del módulo de Detección de Objetos y Navegación Peatonal asistiva en tiempo real (`POST /api/vision/navigate`) exclusivamente con Gemini Cloud, análisis por 3 sectores espaciales (izquierdo, centro, derecho), cálculo de distancia, nivel de riesgo y acción recomendada (`RECTO`, `IZQUIERDA`, `DERECHA`, `DETENERSE`).
- **Added:** Control por hardware para navegación peatonal: inicio continuo con **Subir Volumen** (`KEYCODE_VOLUME_UP`), detención con **Bajar Volumen** (`KEYCODE_VOLUME_DOWN`) y cancelación de peticiones en vuelo al salir de la aplicación o perder visibilidad de pantalla.
- **Added:** Respaldo automático de túnel global HTTPS en `start-tunnel.mjs` con conmutación por SSH TLS a `localhost.run` ante saturación o error 429 de Cloudflare Quick Tunnels.

#### `[1.0.40]` — 2026-11-11
- **Added:** Migración del motor de IA local offline a **SmolVLM2-500M-Video-Instruct Q8_0 GGUF (~520 MB)** ejecutado mediante la librería nativa de C++ **llama.cpp** (`librnllama`) en `GemmaLocalVisionEngine.kt`, superando las limitaciones de latencia y OOM de modelos masivos de 26B/31B.
- **Added:** Servicio de descarga resiliente de modelos locales en segundo plano (`ResilientModelDownloaderService.kt`) con soporte de reanudación y espejos múltiples (túnel activo, HuggingFace Hub oficial y red LAN).
- **Fixed:** Resolución del fallo crítico nativo `fdsan SIGABRT` en Android (cierre forzado de la aplicación al escanear localmente) mediante la eliminación del doble cierre de descriptores de archivo (`ParcelFileDescriptor`) y sincronización de ciclo de vida con `Mutex`.

#### `[1.0.28]` — 2026-11-08
- **Added:** Verificación proactiva de red y disponibilidad de modelos (`HardwareControls.checkInternetStatus()` y `GET /api/vision/status`) al entrar al Escáner Visual y ante eventos `online`/`offline` sin necesidad de enviar primero un fotograma de cámara.
- **Added:** Pipeline de Visión Local Multi-Escala en 3 etapas (`HardwareControlsPlugin.kt`): escaneo de imagen completa + recorte central del 62%, analizador cromático HSV sobre píxeles reales del objeto (`extractDominantColorsInSpanish`) y reconstructor espacial de bloques OCR.
- **Fixed:** Implementado `UtteranceProgressListener` en el motor TTS nativo de Android, deduplicación de `350 ms` en `subscribeToVolumeKeys` y pausa de $1.2\text{ s}$ tras el Toast para garantizar que ninguna notificación hablada se corte antes de terminar.
- **Fixed:** Añadido normalizador fonético anti-deletreo (`normalizeTextForFluentSpeech`) que convierte palabras en MAYÚSCULAS a minúsculas naturales y expande abreviaturas (`ml`, `mg`, `gr`, `kg`, `lt`) para una lectura fluida en español.

#### `[1.0.27]` — 2026-11-08
- **Added:** Empaquetado de los modelos neuronales oficiales de Google ML Kit Offline (`com.google.mlkit:text-recognition:16.0.1` y `com.google.mlkit:image-labeling:17.0.9`) dentro del APK y copia física de los binarios `.tflite` y `.fb` en `backend/src/modules/vision/models/`.

#### `[1.0.25]` — 2026-11-08
- **Added:** Integración en producción de Google Gemini API (`gemini-3.5-flash-lite`) con cadena de 4 modelos de respaldo en `backend/.env` (`GEMINI_FALLBACK_MODELS`), cámara trasera en tiempo real y captura con botón físico de Subir Volumen.

#### `[1.0.21]` — 2026-11-08
- **Added:** Rediseño accesible del Paso 2 de Contacto de Emergencia (estado de vías de alerta con iconos de alta visibilidad) y persistencia bidireccional en `localStorage` entre el Paso 1 y el Paso 2 del registro.

#### `[1.0.17]` — 2026-11-08
- **Changed:** Modal de auto-actualización OTA 100% obligatorio (`mandatory: true`) y silenciado de locuciones redundantes para coexistencia limpia con Android TalkBack.

<a id="s25-4"></a>
### 25.4 Código de conducta

Todo colaborador e investigador debe priorizar la accesibilidad universal, el respeto a la privacidad de las personas con discapacidad visual y la veracidad científica en las pruebas y métricas reportadas.

[↑ Volver al índice](#toc)

---

<a id="s26"></a>
## 26. Licencia, créditos y citación

Esta sección declara la licencia del software, la autoría del proyecto de tesis y el formato estándar de citación académica.

<a id="s26-1"></a>
### 26.1 Licencia

Este proyecto se distribuye bajo la licencia **ISC** (según consta en [`backend/package.json`](backend/package.json)).

<a id="s26-2"></a>
### 26.2 Autores y agradecimientos

- **Autor / Investigador:** Equipo de Investigación del proyecto `tesis_asistente` (Universidad Estatal de Milagro — UNEMI).
- **Tecnologías de terceros agradecidas:** Equipos de Google AI (Gemini & ML Kit), Fastify, Prisma ORM, React y Capacitor.

<a id="s26-3"></a>
### 26.3 Cómo citar

Si utilizas esta arquitectura o código como referencia en trabajos de titulación o artículos científicos, cítalo con el siguiente bloque `CITATION.cff` / BibTeX:

```yaml
cff-version: 1.2.0
title: "Asistente Visual y de Seguridad para Personas con Discapacidad Visual (tesis_asistente)"
authors:
  - family-names: "Bermeo"
    given-names: "M."
    affiliation: "Universidad Estatal de Milagro (UNEMI)"
version: "1.0.75"
date-released: "2026-11-29"
license: "ISC"
repository-code: "tesis_asistente"
```

[↑ Volver al índice](#toc)

---

<a id="s27"></a>
## 27. Glosario técnico

| Acrónimo / Término | Definición técnica en el contexto del proyecto |
| :--- | :--- |
| **3FN (Tercera Forma Normal)** | Nivel de normalización de base de datos relacional donde todo atributo no clave depende únicamente de la clave primaria y no existen dependencias transitivas. |
| **ACID** | Propiedades de Atomicidad, Consistencia, Aislamiento y Durabilidad garantizadas por las transacciones de PostgreSQL y Prisma (`$transaction`). |
| **ADR** | *Architecture Decision Record*: Documento que registra una decisión de arquitectura significativa, su contexto y sus consecuencias. |
| **APK** | *Android Application Package*: Archivo binario instalable para el sistema operativo Android (`AsistenteVisual.apk`). |
| **Argon2id** | Algoritmo criptográfico de derivación y hash de contraseñas resistente a ataques de canal lateral y fuerza bruta por GPU. |
| **BOLA** | *Broken Object Level Authorization*: Vulnerabilidad crítica (OWASP API1) mitigada verificando siempre que `recurso.id_usuario === usuarioAutenticado.id_usuario`. |
| **ONNX Runtime / YOLOv8** | Motor de inferencia neuronal (`onnxruntime-android:1.20.0`) que ejecuta `yolov8l_seg.onnx` (80 clases COCO) y `yolov8m_oiv7.onnx` (601 clases Open Images V7) embebidos en el APK para el Escáner Visual offline. |
| **EfficientNet-Lite2 / ML Kit** | Clasificador TFLite (`efficientnet_lite2.tflite`, $1000$ clases ImageNet) y Google ML Kit (`text-recognition`, `object-detection`, `image-labeling`) embebidos en el APK para OCR y respaldo local en `LocalVisionEngine.kt`. |
| **JWT** | *JSON Web Token*: Estándar de token firmado criptográficamente utilizado para autenticar peticiones hacia la API Fastify. |
| **Nominatim (OSM)** | Servicio de geocodificación inversa de OpenStreetMap utilizado en `mailer.service.ts` para resolver calle/sector, cantón/ciudad, provincia y país en las alertas SOS. |
| **OCR** | *Optical Character Recognition*: Reconocimiento óptico de caracteres para convertir texto impreso en imágenes a texto digital hablado. |
| **OTA** | *Over-The-Air*: Mecanismo de distribución e instalación inalámbrica de nuevas versiones del APK desde `/public/updates/`. |
| **RPD / RPM / TPM** | *Requests Per Day*, *Requests Per Minute* y *Tokens Per Minute*: Límites de tasa y cuota de los modelos en la nube de Google AI Studio. |
| **Soft-Delete** | Borrado lógico de registros mediante las columnas `activo = false` y `eliminado_en = NOW()` sin destruir filas físicas en la base de datos. |
| **SOS** | Señal y protocolo de auxilio inmediato disparado por detección inercial 24/7 (2 patrones biomecánicos 95% Apple Watch sin Patrón C) o tarjeta SOS, con alarma `STREAM_ALARM` y despacho SMTP. |
| **TalkBack** | Lector de pantalla nativo de accesibilidad de Android para personas ciegas y con baja visión. |
| **TTS** | *Text-To-Speech*: Motor de síntesis de voz que convierte texto en locuciones habladas (cola doble búfer en guía peatonal y `UtteranceProgressListener`). |
| **VLM / VQA** | *Vision-Language Model* / *Visual Question Answering*: Modelo multimodal capaz de recibir una imagen y una instrucción de texto para describir objetos y escenas. |

[↑ Volver al índice](#toc)

---

<a id="s28"></a>
## 28. Referencias

1. **World Wide Web Consortium (W3C).** (2023). *Web Content Accessibility Guidelines (WCAG) 2.2*. W3C Recommendation. `https://www.w3.org/TR/WCAG22/`
2. **ISO/IEC.** (2011). *ISO/IEC 25010:2011 Systems and software engineering — Systems and software Quality Requirements and Evaluation (SQuaRE) — System and software quality models*.
3. **OWASP Foundation.** (2023). *OWASP API Security Top 10 2023*. `https://owasp.org/API-Security/`
4. **Google Developers.** (2026). *Gemini API Documentation (`v1beta` generateContent)* & *Google ML Kit Vision On-Device Documentation*. `https://ai.google.dev/gemini-api/docs`
5. **Asamblea Nacional del Ecuador.** (2021). *Ley Orgánica de Protección de Datos Personales (LOPDP)*. Registro Oficial Suplemento 459.

[↑ Volver al índice](#toc)

---

<a id="sA"></a>
## Anexo A. Matriz de trazabilidad completa

| Objetivo | Requisito Funcional | Historia de Usuario | Caso de Uso | Módulo | Endpoint / Componente Clave | Prueba Automatizada Verificada |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **OBJ-01** | `RF-01` | `HU-01` | `CU-01` | `MOD-01` | `POST /api/auth/register` · `RegisterStep1Screen.tsx` · `RegisterStep2EmergencyScreen.tsx` | `routes.test.ts` · `voiceBirthDateParser.test.ts` |
| **OBJ-01** | `RF-02` | `HU-01` | `CU-01` | `MOD-01` | `POST /api/auth/login` (`GOOGLE_ACCOUNT_NO_PASSWORD`) · `GET /api/auth/me` · `sosApi.ts` · `NativeGoogleAuthPlugin.kt` | `routes.test.ts` |
| **OBJ-01** | `RF-03` | `HU-01` | `CU-01` | `MOD-01` | `frontend/src/core/utils/passwordValidator.ts` · `frontend/utils/*` | `passwordValidator.test.ts` |
| **OBJ-02** | `RF-04` | `HU-02` | `CU-02` | `MOD-02` | `MainActivity.kt` (`KEYCODE_VOLUME_UP`) · `HardwareControls.ts` | `HardwareControls.test.ts` |
| **OBJ-02** | `RF-05` | `HU-02` | `CU-02` | `MOD-02` | `POST /api/vision/ocr-scan` · `GeminiService` | `routes.test.ts` · `vision-pipeline.test.ts` |
| **OBJ-02** | `RF-06` | `HU-02` | `CU-02` | `MOD-02` | `POST /api/vision/describe` · `GeminiService` | `routes.test.ts` · `vision-pipeline.test.ts` |
| **OBJ-02**, **OBJ-05** | `RF-07`, `RF-12` | `HU-03` | `CU-03` | `MOD-02`, `MOD-05` | `GET /api/vision/status` · `GET /api/vision/local-model-info` · `LocalVisionEngine.kt` (`YoloOnnxEngine` + ML Kit) · `useLecturaAutomatica.ts` · `textosPantalla.ts` · `HardwareControlsPlugin.kt` | `HardwareControls.test.ts` · `lecturaPantalla.test.tsx` · `routes.test.ts` |
| **OBJ-02** | `RF-08` | — | — | `MOD-03` | `POST /api/vision/navigate` · `ObjectDetectionScreen.tsx` (`1 frame / 3.5 s`, doble búfer TTS) | `vision-pipeline.test.ts` · `schema-integrity.test.ts` |
| **OBJ-04** | `RF-09` | — | `CU-04` | `MOD-04` | `GET/POST/PUT/DELETE /api/contacts` · `ContactoRepository` · `ContactsCrudScreen.tsx` (`sr-only` Google Voice Access) | `soft-delete.test.ts` · `routes.test.ts` |
| **OBJ-03** | `RF-10` | `HU-04` | `CU-05` | `MOD-04` | `InertialFallForegroundService.kt` (95% Apple Watch, 2 patrones + `STREAM_ALARM` + `2x Vol+`) · `InertialFallDetector.ts` | `InertialFallDetector.test.ts` |
| **OBJ-03** | `RF-11` | `HU-04` | `CU-05` | `MOD-04` | `POST /api/sos/dispatch` · `POST /api/sos/cancel` · `mailer.service.ts` (SMTP + Nominatim) · `SendingAlertScreen.tsx` (`escucharContinuo`) · `services/voz.ts` | `routes.test.ts` · `voz.test.ts` |
| **OBJ-05** | `RF-13` | — | — | `MOD-05` | `GET /api/app/latest-version` · `UpdateNotificationModal.tsx` · `HardwareControlsPlugin.requestStartupPermissions` · `build-apk.mjs` | `components.test.tsx` |
| **OBJ-01**, **OBJ-05** | — | — | — | `MOD-06` | `/api/admin/*` · `/api/actividad/*` · `POST /api/comentarios` · `POST /api/logs` · `adminApi.ts` · `ComentarioForm.tsx` (`{ texto }`) | `admin-panel.test.ts` · `admin.test.tsx` |

[↑ Volver al índice](#toc)

---

<a id="sB"></a>
## Anexo B. Registro de decisiones de arquitectura (ADR)

### ADR-001: Arquitectura de Visión Híbrida (Cascada Gemini/Gemma Cloud + Motor Dual ONNX YOLOv8 + ML Kit Embebido)
- **Estado:** Aceptada y actualizada (`v1.0.75`)
- **Fecha:** `2026-11-29` (original `2026-11-08`)
- **Contexto:** El escáner visual requiere descripciones semánticas ricas y lectura de texto en superficies complejas, pero también debe operar sin internet cuando el usuario sale de cobertura Wi-Fi/datos. Los modelos VLM cuantizados descargables (SmolVLM2 GGUF ~545.6 MB) introducían fricción de descarga post-instalación y alta latencia en CPU móvil, mientras que modelos de 26B/31B (~18 GB) son inviables en RAM móvil.
- **Decisión:** Utilizar en modo online una cascada de **4 modelos cloud de alta cuota** (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemma-4-26b-a4b-it` con `thinkingConfig: { thinkingLevel: 'MINIMAL' }` y `maxOutputTokens >= 380` → `gemma-4-31b-it`, timeouts diferenciados `12000 ms` / `18000 ms` / `6000 ms`, `1` reintento rápido tras `350 ms` en `503`, cooldown en RAM exclusivo para `HTTP 429` y parser JSON tolerante a preámbulos de Gemma 4). Para el modo offline en el Escáner Visual, empaquetar directamente en el APK (`mlkit-dual-bundled-v2`, `bundled: true`, `noCompress 'tflite', 'onnx'`) **Google ML Kit Text Recognition (`16.0.1`)** para OCR y **`YoloOnnxEngine.kt`** (`onnxruntime-android:1.20.0`) con **`yolov8l_seg.onnx`** (`87.87 MB`, 80 clases COCO + máscaras `160x160`) + **`yolov8m_oiv7.onnx`** (`50.12 MB`, 601 clases Open Images V7), fusionados por IoU y completitud de objeto en `LocalVisionEngine.kt` + `SpanishVisionDictionary.kt`, con respaldo de ML Kit (`object-detection:17.0.2`, `image-labeling:17.0.9`, `efficientnet_lite2.tflite` `6.83 MB`).
- **Alternativas consideradas:** (A) Depender 100% de la nube (descartado por dejar ciego al sistema sin red); (B) Empaquetar modelos `.task` / 26B-31B en el APK (descartado por tamaño y OOM); (C) Descarga post-instalación de VLM GGUF via `llama.cpp` (descartado por fricción de descarga de ~545.6 MB y latencia en CPU).
- **Consecuencias:** Disponibilidad offline inmediata desde el primer arranque sin descargas externas, cobertura de 681+ clases combinadas (COCO + Open Images V7) y OCR rápido en español.

### ADR-002: Política Estricta de Borrado Lógico (`Soft-Delete`) en Entidades Críticas
- **Estado:** Aceptada
- **Fecha:** `2026-11-01`
- **Contexto:** La eliminación física (`DELETE`) de un usuario o de un contacto de emergencia rompería la integridad histórica de las tablas `alertas`, `notificaciones` y `logs_auditoria`.
- **Decisión:** Implementar borrado lógico obligatorio mediante las columnas `activo = false` y `eliminado_en = NOW()` en `usuarios` y `contactos_emergencia`, verificado por pruebas unitarias automatizadas (`soft-delete.test.ts`).
- **Consecuencias:** Preservación del 100% de la trazabilidad forense de emergencias y sesiones de asistencia.

### ADR-003: Captura con Botón Físico `KEYCODE_VOLUME_UP`, Verificación Proactiva de Red y `UtteranceProgressListener`
- **Estado:** Aceptada
- **Fecha:** `2026-11-08`
- **Contexto:** Para una persona ciega resulta difícil tocar un botón en pantalla mientras encuadra un objeto; además, si la app no verifica la red antes de tomar la foto o no espera a que el motor TTS termine de hablar, los avisos de Toast se cortaban a la mitad.
- **Decisión:** Interceptar `KEYCODE_VOLUME_UP` en `MainActivity.kt` con deduplicación de `350 ms`, verificar la red proactivamente al abrir el escáner (`checkInternetStatus` + `/api/vision/status`) y enlazar `HardwareControls.speak()` con `UtteranceProgressListener.onDone` más una pausa de $1.2\text{ s}$ tras el Toast.
- **Consecuencias:** Experiencia auditiva fluida, cero avisos cortados y ergonomía física inmediata.

### ADR-009: Panel Administrativo Full-Stack en PostgreSQL, Telemetría Fail-Safe y Logging con Retención 14d
- **Estado:** Aceptada (`v1.0.75`)
- **Fecha:** `2026-11-29` (original `2026-11-19`)
- **Contexto:** El panel `/admin/*` operaba inicialmente en modo `mock` (`adminMockData.ts`) sin persistencia de sesiones de app, comentarios de usuarios ni registro centralizado de errores HTTP `5xx` o fallos móviles.
- **Decisión:** Añadir la migración `20261117040710_panel_admin` (`sesiones_app`, `comentarios`, `registros_error`, total **24 tablas**), exponer `/api/admin/*` protegido por guardia `soloAdmin` (`ADMIN` en BD + fallback `admin123@gmail.com` en `esAdmin.ts`), `/api/actividad/*`, `POST /api/comentarios` (`ComentarioForm.tsx` simplificado enviando `{ texto }`) y `POST /api/logs`, junto con `config/logs.ts` (`LOG_DIR`, retención de 14 días, saneamiento con `sanear.ts` y persistencia automática de 5xx).
- **Consecuencias:** Observabilidad real en producción, trazabilidad de errores y comentarios sin bloquear la experiencia del usuario final (telemetría fail-safe).

[↑ Volver al índice](#toc)

---

<a id="sC"></a>
## Anexo C. Checklist de entrega (`Definition of Done` del README)

- [x] **Portada + TOC completo:** Incluye todas las secciones `0` a `28` y Anexos `A`, `B` y `C` con anclas explícitas `<a id="sN"></a>` y enlaces funcionales.
- [x] **Numeración fija respetada:** Las secciones condicionales sin aplicación llevan declaración explícita `No aplica: <motivo>`.
- [x] **Veracidad y evidencia trazable (P1, P2):** Cada versión, comando, tabla, modelo de IA y ruta REST proviene directamente de `package.json`, `schema.prisma`, `app.ts` y el código fuente real.
- [x] **Seguridad documental (P10):** Ningún secreto real ni clave API expuesta (uso de placeholders `<TU_GEMINI_API_KEY>`, `<TU_JWT_SECRET>`).
- [x] **Catálogo completo de diagramas Mermaid validados:** Incluye `mindmap` (1.4), dependencias de módulos (3.1), C4-1 (6.2), C4-2 (6.3), C4-3 (6.4), despliegue (6.7), pipeline de inferencia IA (7.3), árbol y secuencia de fallback IA (7.9), algoritmo de caída inercial (8.2), diagrama ER de 24 tablas (9.1), casos de uso (13.1), topología de pantallas (14.3), recorrido de usuario `journey` (14.4), flujo de negocio (15.1), máquina de estados (15.2), secuencia SOS (15.3), DFD (15.4), pipeline de calidad (17.4), `gitGraph` (23.3) y `gantt` (23.5).

[↑ Volver al índice](#toc)
