import java.util.Properties
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Ключ для релизной подписи в git не хранится: android/keystore.properties + .jks (лежат локально и в .gitignore).
// Если файла нет (чужой клон, черновая сборка) — release подписывается отладочным ключом.
val keystoreProperties = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.isFile) file.inputStream().use { load(it) }
}
val hasReleaseKey = keystoreProperties.getProperty("storeFile") != null

android {
    namespace = "org.zimview.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "org.zimview.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 5
        versionName = "1.4"
    }

    // Вьюер тот же, что и для браузера: одна папка viewer/ на два фронта
    sourceSets["main"].assets.srcDir("../../viewer")

    signingConfigs {
        if (hasReleaseKey) {
            create("release") {
                storeFile = rootProject.file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Релизный ключ из android/keystore.properties (в git не попадает); без него — отладочный,
            // чтобы черновую сборку можно было поставить на телефон без секретов.
            signingConfig = if (hasReleaseKey) {
                signingConfigs.getByName("release")
            } else {
                println("ВНИМАНИЕ: android/keystore.properties не найден — release подписывается отладочным ключом")
                signingConfigs.getByName("debug")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        buildConfig = false
    }

    // Robolectric-тестам запуска нужны настоящие ресурсы и манифест
    testOptions {
        unitTests.isIncludeAndroidResources = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    // Без сторонних библиотек: только платформенные API и Kotlin stdlib
    testImplementation("junit:junit:4.13.2")
    // Настоящий org.json вместо заглушки из android.jar
    testImplementation("org.json:json:20240303")
    // Запуск MainActivity/ServerService на JVM: ловит падения старта вроде NPE в paintBars
    testImplementation("org.robolectric:robolectric:4.18.1")
}
