package com.tesis.asistente

import androidx.activity.result.ActivityResult
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInAccount
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException

@CapacitorPlugin(name = "NativeGoogleAuth")
class NativeGoogleAuthPlugin : Plugin() {

    @PluginMethod
    fun signIn(call: PluginCall) {
        val act = activity ?: return call.reject("Activity no disponible")
        try {
            val serverClientId = call.getString("serverClientId")

            val gsoBuilder = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                .requestEmail()
                .requestProfile()

            if (!serverClientId.isNullOrBlank()) {
                gsoBuilder.requestIdToken(serverClientId)
                gsoBuilder.requestServerAuthCode(serverClientId)
            }

            val gso = gsoBuilder.build()
            val client = GoogleSignIn.getClient(act, gso)

            // Desconectar sesión previa para que el usuario siempre pueda seleccionar cuenta
            client.signOut().addOnCompleteListener {
                val signInIntent = client.signInIntent
                startActivityForResult(call, signInIntent, "googleSignInCallback")
            }
        } catch (e: Exception) {
            call.reject("Error al iniciar Google Sign-In: ${e.message}", e)
        }
    }

    @ActivityCallback
    private fun googleSignInCallback(call: PluginCall, result: ActivityResult) {
        val data = result.data
        val task = GoogleSignIn.getSignedInAccountFromIntent(data)
        try {
            val account: GoogleSignInAccount = task.getResult(ApiException::class.java)
            val ret = JSObject().apply {
                put("id", account.id ?: "")
                put("email", account.email ?: "")
                put("name", account.displayName ?: "")
                put("givenName", account.givenName ?: "")
                put("familyName", account.familyName ?: "")
                put("photoUrl", account.photoUrl?.toString() ?: "")
                put("idToken", account.idToken ?: "")
                put("serverAuthCode", account.serverAuthCode ?: "")
                put("cancelled", false)
            }
            call.resolve(ret)
        } catch (e: ApiException) {
            // Cancelación voluntaria del usuario (12501 = SIGN_IN_CANCELLED, 16 = CANCELED, 12502 = CURRENTLY_IN_PROGRESS)
            if (e.statusCode == 12501 || e.statusCode == 16 || e.statusCode == 12502) {
                val ret = JSObject().apply {
                    put("cancelled", true)
                }
                call.resolve(ret)
                return
            }
            call.reject("No se pudo iniciar sesión con Google (Código ${e.statusCode})", e)
        }
    }

    @PluginMethod
    fun signOut(call: PluginCall) {
        val act = activity ?: return call.reject("Activity no disponible")
        try {
            val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN).build()
            val client = GoogleSignIn.getClient(act, gso)
            client.signOut().addOnCompleteListener {
                call.resolve(JSObject().put("success", true))
            }
        } catch (e: Exception) {
            call.reject("Error al cerrar sesión de Google: ${e.message}", e)
        }
    }
}

