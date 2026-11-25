"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";

/**
 * Every tool workspace, loaded on demand. This client module is the only
 * place the workspace chunks are referenced, so a tool page downloads only
 * the code (and libraries) of the tool it shows.
 */

const SvgViewer = dynamic(() => import("@/components/tools/developer/SvgViewer").then((m) => m.SvgViewer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const SvgOptimizer = dynamic(() => import("@/components/tools/developer/SvgOptimizer").then((m) => m.SvgOptimizer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageResizer = dynamic(() => import("@/components/tools/generators/ImageResizer").then((m) => m.ImageResizer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageCropper = dynamic(() => import("@/components/tools/generators/ImageCropper").then((m) => m.ImageCropper), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageRotator = dynamic(() => import("@/components/tools/generators/ImageRotator").then((m) => m.ImageRotator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageFormatConverter = dynamic(() => import("@/components/tools/generators/ImageFormatConverter").then((m) => m.ImageFormatConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageCompressor = dynamic(() => import("@/components/tools/generators/ImageCompressor").then((m) => m.ImageCompressor), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageColorPicker = dynamic(() => import("@/components/tools/generators/ImageColorPicker").then((m) => m.ImageColorPicker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageBase64Converter = dynamic(() => import("@/components/tools/generators/ImageBase64Converter").then((m) => m.ImageBase64Converter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BulkImageCompressor = dynamic(() => import("@/components/tools/generators/BulkImageCompressor").then((m) => m.BulkImageCompressor), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BulkImageResizer = dynamic(() => import("@/components/tools/generators/BulkImageResizer").then((m) => m.BulkImageResizer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WebpConverter = dynamic(() => import("@/components/tools/generators/WebpConverter").then((m) => m.WebpConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageWatermark = dynamic(() => import("@/components/tools/generators/ImageWatermark").then((m) => m.ImageWatermark), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const PhotoEnhancer = dynamic(() => import("@/components/tools/generators/PhotoEnhancer").then((m) => m.PhotoEnhancer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageMetadataRemover = dynamic(() => import("@/components/tools/generators/ImageMetadataRemover").then((m) => m.ImageMetadataRemover), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const AvifConverter = dynamic(() => import("@/components/tools/generators/AvifConverter").then((m) => m.AvifConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const SvgToPng = dynamic(() => import("@/components/tools/generators/SvgToPng").then((m) => m.SvgToPng), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageToText = dynamic(() => import("@/components/tools/generators/ImageToText").then((m) => m.ImageToText), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HeicConverter = dynamic(() => import("@/components/tools/generators/HeicConverter").then((m) => m.HeicConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const MemeGenerator = dynamic(() => import("@/components/tools/generators/MemeGenerator").then((m) => m.MemeGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BlurImage = dynamic(() => import("@/components/tools/generators/BlurImage").then((m) => m.BlurImage), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JpgToPng = dynamic(() => import("@/components/tools/generators/ImageFormatLandings").then((m) => m.JpgToPng), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const PngToJpg = dynamic(() => import("@/components/tools/generators/ImageFormatLandings").then((m) => m.PngToJpg), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WebpToJpg = dynamic(() => import("@/components/tools/generators/ImageFormatLandings").then((m) => m.WebpToJpg), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WebpToPng = dynamic(() => import("@/components/tools/generators/ImageFormatLandings").then((m) => m.WebpToPng), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ImageFilters = dynamic(() => import("@/components/tools/generators/ImageFilters").then((m) => m.ImageFilters), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BlackAndWhiteImage = dynamic(() => import("@/components/tools/generators/ImageFilterLandings").then((m) => m.BlackAndWhiteImage), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BackgroundRemover = dynamic(() => import("@/components/tools/generators/BackgroundRemover").then((m) => m.BackgroundRemover), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WordCounter = dynamic(() => import("@/components/tools/text/WordCounter").then((m) => m.WordCounter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CaseConverter = dynamic(() => import("@/components/tools/text/CaseConverter").then((m) => m.CaseConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextCleaner = dynamic(() => import("@/components/tools/text/TextCleaner").then((m) => m.TextCleaner), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const DuplicateLineRemover = dynamic(() => import("@/components/tools/text/DuplicateLineRemover").then((m) => m.DuplicateLineRemover), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextReverser = dynamic(() => import("@/components/tools/text/TextReverser").then((m) => m.TextReverser), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextSorter = dynamic(() => import("@/components/tools/text/TextSorter").then((m) => m.TextSorter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const FindReplace = dynamic(() => import("@/components/tools/text/FindReplace").then((m) => m.FindReplace), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const NumberToWords = dynamic(() => import("@/components/tools/text/NumberToWords").then((m) => m.NumberToWords), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const MarkdownEditor = dynamic(() => import("@/components/tools/text/MarkdownEditor").then((m) => m.MarkdownEditor), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WordEditor = dynamic(() => import("@/components/tools/text/WordEditor").then((m) => m.WordEditor), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextFileMerger = dynamic(() => import("@/components/tools/text/TextFileMerger").then((m) => m.TextFileMerger), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextDiffChecker = dynamic(() => import("@/components/tools/developer/TextDiffChecker").then((m) => m.TextDiffChecker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CharacterCounter = dynamic(() => import("@/components/tools/text/CharacterCounter").then((m) => m.CharacterCounter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const MorseTranslator = dynamic(() => import("@/components/tools/text/MorseTranslator").then((m) => m.MorseTranslator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextToBinary = dynamic(() => import("@/components/tools/text/TextToBinary").then((m) => m.TextToBinary), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TypingSpeedTest = dynamic(() => import("@/components/tools/text/TypingSpeedTest").then((m) => m.TypingSpeedTest), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const FancyTextGenerator = dynamic(() => import("@/components/tools/text/FancyTextGenerator").then((m) => m.FancyTextGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ReadingTimeCalculator = dynamic(() => import("@/components/tools/calculators/ReadingTimeCalculator").then((m) => m.ReadingTimeCalculator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const TextRepeater = dynamic(() => import("@/components/tools/text/TextRepeater").then((m) => m.TextRepeater), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CaesarCipher = dynamic(() => import("@/components/tools/text/CaesarCipher").then((m) => m.CaesarCipher), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JsonFormatter = dynamic(() => import("@/components/tools/developer/JsonFormatter").then((m) => m.JsonFormatter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const Base64Converter = dynamic(() => import("@/components/tools/developer/Base64Converter").then((m) => m.Base64Converter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HashGenerator = dynamic(() => import("@/components/tools/developer/HashGenerator").then((m) => m.HashGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JsonValidator = dynamic(() => import("@/components/tools/developer/JsonValidator").then((m) => m.JsonValidator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JsonMinifier = dynamic(() => import("@/components/tools/developer/JsonMinifier").then((m) => m.JsonMinifier), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssMinifier = dynamic(() => import("@/components/tools/developer/CssMinifier").then((m) => m.CssMinifier), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JsMinifier = dynamic(() => import("@/components/tools/developer/JsMinifier").then((m) => m.JsMinifier), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HtmlFormatter = dynamic(() => import("@/components/tools/developer/HtmlFormatter").then((m) => m.HtmlFormatter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const UrlCodec = dynamic(() => import("@/components/tools/developer/UrlCodec").then((m) => m.UrlCodec), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HtmlEntityCodec = dynamic(() => import("@/components/tools/developer/HtmlEntityCodec").then((m) => m.HtmlEntityCodec), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JwtDecoder = dynamic(() => import("@/components/tools/developer/JwtDecoder").then((m) => m.JwtDecoder), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const RegexTester = dynamic(() => import("@/components/tools/developer/RegexTester").then((m) => m.RegexTester), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const XmlFormatter = dynamic(() => import("@/components/tools/developer/XmlFormatter").then((m) => m.XmlFormatter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const UnixTimestampConverter = dynamic(() => import("@/components/tools/developer/UnixTimestampConverter").then((m) => m.UnixTimestampConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CronParser = dynamic(() => import("@/components/tools/developer/CronParser").then((m) => m.CronParser), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JsonToTypescript = dynamic(() => import("@/components/tools/developer/JsonToTypescript").then((m) => m.JsonToTypescript), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const SubnetCalculator = dynamic(() => import("@/components/tools/developer/SubnetCalculator").then((m) => m.SubnetCalculator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ChmodCalculator = dynamic(() => import("@/components/tools/developer/ChmodCalculator").then((m) => m.ChmodCalculator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const SqlFormatter = dynamic(() => import("@/components/tools/developer/DataFormatTools").then((m) => m.SqlFormatter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HtmlToMarkdown = dynamic(() => import("@/components/tools/developer/DataFormatTools").then((m) => m.HtmlToMarkdown), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const AsciiTable = dynamic(() => import("@/components/tools/developer/AsciiTable").then((m) => m.AsciiTable), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const JwtGenerator = dynamic(() => import("@/components/tools/developer/JwtGenerator").then((m) => m.JwtGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const YamlValidator = dynamic(() => import("@/components/tools/developer/YamlValidator").then((m) => m.YamlValidator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssFormatter = dynamic(() => import("@/components/tools/developer/CssFormatter").then((m) => m.CssFormatter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const DockerfileGenerator = dynamic(() => import("@/components/tools/developer/DockerfileGenerator").then((m) => m.DockerfileGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const SlugGenerator = dynamic(() => import("@/components/tools/developer/SlugGenerator").then((m) => m.SlugGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const FaviconGenerator = dynamic(() => import("@/components/tools/generators/FaviconGenerator").then((m) => m.FaviconGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const UtmLinkBuilder = dynamic(() => import("@/components/tools/developer/UtmLinkBuilder").then((m) => m.UtmLinkBuilder), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ReadabilityAnalyzer = dynamic(() => import("@/components/tools/text/ReadabilityAnalyzer").then((m) => m.ReadabilityAnalyzer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const KeywordDensityChecker = dynamic(() => import("@/components/tools/text/KeywordDensityChecker").then((m) => m.KeywordDensityChecker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HttpStatusCodes = dynamic(() => import("@/components/tools/developer/HttpStatusCodes").then((m) => m.HttpStatusCodes), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const RobotsTxtGenerator = dynamic(() => import("@/components/tools/developer/RobotsTxtGenerator").then((m) => m.RobotsTxtGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const MetaTagGenerator = dynamic(() => import("@/components/tools/developer/MetaTagGenerator").then((m) => m.MetaTagGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WordFrequencyCounter = dynamic(() => import("@/components/tools/text/WordFrequencyCounter").then((m) => m.WordFrequencyCounter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const MarketingMetricsCalculator = dynamic(() => import("@/components/tools/calculators/MarketingMetricsCalculator").then((m) => m.MarketingMetricsCalculator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const UserAgentParser = dynamic(() => import("@/components/tools/developer/UserAgentParser").then((m) => m.UserAgentParser), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const HtaccessGenerator = dynamic(() => import("@/components/tools/developer/HtaccessGenerator").then((m) => m.HtaccessGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ColorPaletteGenerator = dynamic(() => import("@/components/tools/generators/ColorPaletteGenerator").then((m) => m.ColorPaletteGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const GradientGenerator = dynamic(() => import("@/components/tools/generators/GradientGenerator").then((m) => m.GradientGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssBoxShadowGenerator = dynamic(() => import("@/components/tools/developer/CssBoxShadowGenerator").then((m) => m.CssBoxShadowGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssBorderRadiusGenerator = dynamic(() => import("@/components/tools/developer/CssBorderRadiusGenerator").then((m) => m.CssBorderRadiusGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ColorContrastChecker = dynamic(() => import("@/components/tools/developer/ColorContrastChecker").then((m) => m.ColorContrastChecker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ColorConverter = dynamic(() => import("@/components/tools/developer/ColorConverter").then((m) => m.ColorConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssUnitConverter = dynamic(() => import("@/components/tools/developer/CssUnitConverter").then((m) => m.CssUnitConverter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssFlexboxGenerator = dynamic(() => import("@/components/tools/developer/CssFlexboxGenerator").then((m) => m.CssFlexboxGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssGridGenerator = dynamic(() => import("@/components/tools/developer/CssGridGenerator").then((m) => m.CssGridGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const GlassmorphismGenerator = dynamic(() => import("@/components/tools/developer/GlassmorphismGenerator").then((m) => m.GlassmorphismGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CssTextShadowGenerator = dynamic(() => import("@/components/tools/developer/CssTextShadowGenerator").then((m) => m.CssTextShadowGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const QrGenerator = dynamic(() => import("@/components/tools/generators/QrGenerator").then((m) => m.QrGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const PasswordGenerator = dynamic(() => import("@/components/tools/generators/PasswordGenerator").then((m) => m.PasswordGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const LoremGenerator = dynamic(() => import("@/components/tools/generators/LoremGenerator").then((m) => m.LoremGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const UuidGenerator = dynamic(() => import("@/components/tools/generators/UuidGenerator").then((m) => m.UuidGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BarcodeGenerator = dynamic(() => import("@/components/tools/generators/BarcodeGenerator").then((m) => m.BarcodeGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const RandomNumberGenerator = dynamic(() => import("@/components/tools/generators/RandomNumberGenerator").then((m) => m.RandomNumberGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const PasswordStrengthChecker = dynamic(() => import("@/components/tools/generators/PasswordStrengthChecker").then((m) => m.PasswordStrengthChecker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const RandomPicker = dynamic(() => import("@/components/tools/generators/RandomPicker").then((m) => m.RandomPicker), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const DecisionWheel = dynamic(() => import("@/components/tools/generators/DecisionWheel").then((m) => m.DecisionWheel), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const CoinFlipper = dynamic(() => import("@/components/tools/generators/CoinFlipper").then((m) => m.CoinFlipper), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const DiceRoller = dynamic(() => import("@/components/tools/generators/DiceRoller").then((m) => m.DiceRoller), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const Metronome = dynamic(() => import("@/components/tools/generators/Metronome").then((m) => m.Metronome), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ToneGenerator = dynamic(() => import("@/components/tools/generators/ToneGenerator").then((m) => m.ToneGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const BpmCounter = dynamic(() => import("@/components/tools/generators/BpmCounter").then((m) => m.BpmCounter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const NoiseGenerator = dynamic(() => import("@/components/tools/generators/NoiseGenerator").then((m) => m.NoiseGenerator), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const AudioRecorder = dynamic(() => import("@/components/tools/generators/AudioRecorder").then((m) => m.AudioRecorder), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const AudioTrimmer = dynamic(() => import("@/components/tools/generators/AudioTrimmer").then((m) => m.AudioTrimmer), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const WebcamTester = dynamic(() => import("@/components/tools/generators/WebcamTester").then((m) => m.WebcamTester), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const Teleprompter = dynamic(() => import("@/components/tools/generators/Teleprompter").then((m) => m.Teleprompter), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const ScreenRecorder = dynamic(() => import("@/components/tools/generators/ScreenRecorder").then((m) => m.ScreenRecorder), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });
const VideoToMp3 = dynamic(() => import("@/components/tools/generators/VideoToMp3").then((m) => m.VideoToMp3), { ssr: false, loading: () => <div className="workspaceSkeleton" aria-hidden="true" /> });

export const WORKSPACE_COMPONENTS: Record<string, ComponentType> = {
  "svg-viewer": SvgViewer,
  "svg-optimizer": SvgOptimizer,
  "image-resizer": ImageResizer,
  "image-cropper": ImageCropper,
  "image-rotator": ImageRotator,
  "image-format-converter": ImageFormatConverter,
  "image-compressor": ImageCompressor,
  "image-color-picker": ImageColorPicker,
  "image-base64-converter": ImageBase64Converter,
  "bulk-image-compressor": BulkImageCompressor,
  "bulk-image-resizer": BulkImageResizer,
  "webp-converter": WebpConverter,
  "image-watermark": ImageWatermark,
  "photo-enhancer": PhotoEnhancer,
  "image-metadata-remover": ImageMetadataRemover,
  "avif-converter": AvifConverter,
  "svg-to-png": SvgToPng,
  "image-to-text": ImageToText,
  "heic-to-jpg": HeicConverter,
  "meme-generator": MemeGenerator,
  "blur-image": BlurImage,
  "jpg-to-png": JpgToPng,
  "png-to-jpg": PngToJpg,
  "webp-to-jpg": WebpToJpg,
  "webp-to-png": WebpToPng,
  "image-filters": ImageFilters,
  "black-and-white-image": BlackAndWhiteImage,
  "background-remover": BackgroundRemover,
  "word-counter": WordCounter,
  "case-converter": CaseConverter,
  "text-cleaner": TextCleaner,
  "duplicate-line-remover": DuplicateLineRemover,
  "text-reverser": TextReverser,
  "text-sorter": TextSorter,
  "find-replace-text": FindReplace,
  "number-to-words": NumberToWords,
  "markdown-editor": MarkdownEditor,
  "word-editor": WordEditor,
  "text-file-merger": TextFileMerger,
  "text-diff-checker": TextDiffChecker,
  "character-counter": CharacterCounter,
  "morse-code-translator": MorseTranslator,
  "text-to-binary-converter": TextToBinary,
  "typing-speed-test": TypingSpeedTest,
  "fancy-text-generator": FancyTextGenerator,
  "reading-time-calculator": ReadingTimeCalculator,
  "text-repeater": TextRepeater,
  "caesar-cipher": CaesarCipher,
  "json-formatter": JsonFormatter,
  "base64-converter": Base64Converter,
  "hash-generator": HashGenerator,
  "json-validator": JsonValidator,
  "json-minifier": JsonMinifier,
  "css-minifier": CssMinifier,
  "js-minifier": JsMinifier,
  "html-formatter": HtmlFormatter,
  "url-encoder-decoder": UrlCodec,
  "html-entity-encoder": HtmlEntityCodec,
  "jwt-decoder": JwtDecoder,
  "regex-tester": RegexTester,
  "xml-formatter": XmlFormatter,
  "unix-timestamp-converter": UnixTimestampConverter,
  "cron-expression-parser": CronParser,
  "json-to-typescript": JsonToTypescript,
  "subnet-calculator": SubnetCalculator,
  "chmod-calculator": ChmodCalculator,
  "sql-formatter": SqlFormatter,
  "html-to-markdown": HtmlToMarkdown,
  "ascii-table": AsciiTable,
  "jwt-generator": JwtGenerator,
  "yaml-validator": YamlValidator,
  "css-formatter": CssFormatter,
  "dockerfile-generator": DockerfileGenerator,
  "slug-generator": SlugGenerator,
  "favicon-generator": FaviconGenerator,
  "utm-link-builder": UtmLinkBuilder,
  "readability-analyzer": ReadabilityAnalyzer,
  "keyword-density-checker": KeywordDensityChecker,
  "http-status-codes": HttpStatusCodes,
  "robots-txt-generator": RobotsTxtGenerator,
  "meta-tag-generator": MetaTagGenerator,
  "word-frequency-counter": WordFrequencyCounter,
  "marketing-metrics-calculator": MarketingMetricsCalculator,
  "user-agent-parser": UserAgentParser,
  "htaccess-generator": HtaccessGenerator,
  "color-palette-generator": ColorPaletteGenerator,
  "gradient-generator": GradientGenerator,
  "css-box-shadow-generator": CssBoxShadowGenerator,
  "css-border-radius-generator": CssBorderRadiusGenerator,
  "color-contrast-checker": ColorContrastChecker,
  "color-converter": ColorConverter,
  "px-to-rem-converter": CssUnitConverter,
  "css-flexbox-generator": CssFlexboxGenerator,
  "css-grid-generator": CssGridGenerator,
  "glassmorphism-generator": GlassmorphismGenerator,
  "css-text-shadow-generator": CssTextShadowGenerator,
  "qr-code-generator": QrGenerator,
  "password-generator": PasswordGenerator,
  "lorem-ipsum-generator": LoremGenerator,
  "uuid-generator": UuidGenerator,
  "barcode-generator": BarcodeGenerator,
  "random-number-generator": RandomNumberGenerator,
  "password-strength-checker": PasswordStrengthChecker,
  "random-picker": RandomPicker,
  "decision-wheel": DecisionWheel,
  "coin-flipper": CoinFlipper,
  "dice-roller": DiceRoller,
  "metronome": Metronome,
  "tone-generator": ToneGenerator,
  "bpm-counter": BpmCounter,
  "noise-generator": NoiseGenerator,
  "audio-recorder": AudioRecorder,
  "audio-trimmer": AudioTrimmer,
  "webcam-tester": WebcamTester,
  "teleprompter": Teleprompter,
  "screen-recorder": ScreenRecorder,
  "video-to-mp3": VideoToMp3,
};
